#!/usr/bin/env python
"""Build the multi-animation toon sprite sheet from the rigged Blender passes.

build_character.py imports this: reduce_unit turns one unit's passes (a clip of the base or
of one layer, in one direction) into finished frames, in a process pool, and write_outputs
builds the sheets, JSON and review GIFs from those frames. A design with layers also gets
one sheet per layer, <stem>__<layer>.png and .json, with the same animations and frames as
the base sheet: the game draws a worn layer's frame over the base's. Review GIFs show each
layer worn.

Run on its own, it builds everything from a folder of passes:

  .venv/bin/python scripts/export_rigged.py --config c.json --passes DIR --out DIR [--gifs DIR]
"""
import argparse
import json
import math
import os
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image

from character_data import MASK, load_render_config, sheet_colours
from export_toon import PREVIEW_BG, Palette, build_frame, layer_frame, masked_frame
from frame_cache import save_frames
from sheet_pack import pack

# Clips shown in each layer's review GIFs (those the sheet has).
LAYER_GIF_CLIPS = ("idle", "walk", "guard", "swing", "run_armed", "hurt", "death")


# ----- passes to frames (in pool workers) ------------------------------------
_worker = {}


def depth_threshold(cfg):
    # The depth pass spans more metres in a bigger frame, so the same step is a smaller value.
    return cfg["outline"]["depth_threshold"] / cfg["camera"].get("depth_scale", 1.0)


def init_worker(cfg):
    _worker.update(palette=Palette(cfg), size=cfg["sprite"]["size"],
                   threshold=depth_threshold(cfg))


def reduce_unit(task):
    """Reduce one unit's passes to frames.

    task is (passes folder, unit, clip, direction, frame count, cache file or None, clip
    info or None). With a cache file the frames are saved there (with the info, for the
    base) and None is returned; otherwise ((unit, clip, direction), (frames, depth))."""
    passes, unit, clip, direction, count, target, info = task
    palette, size, threshold = _worker["palette"], _worker["size"], _worker["threshold"]
    names = [f"{clip}_{i:02d}" for i in range(count)]
    if unit == "base":
        folder = Path(passes) / direction
        # A design with layers has the mask material, as does a body with a waterline; the base
        # may hold stand-ins in it.
        frame = ((lambda n: masked_frame(folder, n, palette, size, threshold, MASK))
                 if MASK in palette.names else
                 (lambda n: build_frame(folder, n, palette, size, threshold)))
        frames = np.stack([np.asarray(frame(n)) for n in names])
        depth = None
    else:
        folder = Path(passes) / "layers" / unit / direction
        pairs = [layer_frame(folder, n, palette, size, threshold, MASK) for n in names]
        frames = np.stack([np.asarray(image) for image, _ in pairs])
        depth = np.stack([np.asarray(far) for _, far in pairs])
    if target:
        save_frames(Path(target), frames, depth, info)
        return None
    return (unit, clip, direction), (frames, depth)


def make_pool(cfg):
    return Pool(os.cpu_count(), initializer=init_worker, initargs=(cfg,))


# ----- frames to sheets and GIFs ---------------------------------------------
def build_sheet(cfg, fps, frames, unit):
    """Every clip's frames of one unit in every direction, from frames[(unit, clip,
    direction)] = (images, depth or None). Returns the unpacked sheet, its animations, and the
    unpacked depth sheet (None without depth)."""
    sprite = cfg["sprite"]
    size, directions = sprite["size"], sprite["directions"]
    columns = max(c["frames"] for c in cfg["clips"])
    rows = len(cfg["clips"]) * len(directions)
    sheet = np.zeros((size * rows, size * columns, 4), dtype=np.uint8)
    depth = None
    animations, row = {}, 0
    for clip in cfg["clips"]:
        name = clip["name"]
        for direction in directions:
            images, far = frames[(unit, name, direction)]
            if far is not None and depth is None:
                depth = np.zeros(sheet.shape[:2], dtype=np.uint8)
            for col in range(clip["frames"]):
                sheet[row * size:(row + 1) * size, col * size:(col + 1) * size] = images[col]
                if far is not None:
                    depth[row * size:(row + 1) * size, col * size:(col + 1) * size] = far[col]
            animations[f"{name}_{direction}"] = {
                "row": row, "fps": fps[name], "loop": clip.get("loop", True),
                "frames": [{"x": c * size, "y": row * size, "w": size, "h": size}
                           for c in range(clip["frames"])],
            }
            row += 1
    return (Image.fromarray(sheet, "RGBA"), animations,
            None if depth is None else Image.fromarray(depth, "L"))


def write_gif(task):
    """All directions of one clip side by side. task is (path, fps, cells, under): cells is
    (directions, frames, size, size, 4); under, if given, is drawn first (the base under a
    layer)."""
    path, fps, cells, under = task
    count, frame_count, size = cells.shape[0], cells.shape[1], cells.shape[2]
    scale = 2
    across = min(count, 4)
    down = math.ceil(count / across)
    frames = []
    for index in range(frame_count):
        canvas = Image.new("RGB", (size * scale * across, size * scale * down), PREVIEW_BG)
        for i in range(count):
            cell = Image.fromarray(cells[i, index], "RGBA")
            if under is not None:
                base = Image.fromarray(under[i, index], "RGBA").copy()
                base.alpha_composite(cell)
                cell = base
            big = cell.resize((size * scale,) * 2, Image.NEAREST)
            canvas.paste(big, (i % across * size * scale, i // across * size * scale), big)
        frames.append(canvas.quantize(colors=255, dither=Image.Dither.NONE))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=round(1000 / fps), loop=0)


def gif_cells(frames, unit, clip, directions):
    return np.stack([frames[(unit, clip, d)][0] for d in directions])


def gif_tasks(cfg, frames, fps, gifs, clips, directions, layers, layer_clips=None):
    """GIF jobs: each clip of the base, and each layer worn over the base for layer_clips
    (every clip when None)."""
    stem = cfg["sprite"]["name"]
    tasks = []
    for name in clips:
        tasks.append((gifs / f"{stem}_{name}.gif", fps[name],
                      gif_cells(frames, "base", name, directions), None))
    for layer in layers:
        for name in clips:
            if layer_clips is not None and name not in layer_clips:
                continue
            tasks.append((gifs / f"{stem}__{layer}_{name}.gif", fps[name],
                          gif_cells(frames, layer, name, directions),
                          gif_cells(frames, "base", name, directions)))
    return tasks


def write_layer(cfg, fps, frames, lname, sheets, common):
    """One gear layer's sheet, depth image and JSON; gives its name. `common`: the base sheet's fields."""
    size, stem = cfg["sprite"]["size"], cfg["sprite"]["name"]
    layer_sheet, layer_animations, layer_depth = build_sheet(cfg, fps, frames, lname)
    layer_stem = f"{stem}__{lname}"
    packed, layer_animations, packed_depth = pack(layer_sheet, layer_animations, size,
                                                  depth=layer_depth)
    packed.save(sheets / f"{layer_stem}.png", optimize=True)
    packed_depth.save(sheets / f"{layer_stem}_depth.png", optimize=True)
    (sheets / f"{layer_stem}.json").write_text(json.dumps({
        "character_id": cfg.get("character_id"), "layer_of": stem, "layer": lname,
        "image": f"{layer_stem}.png",
        # Closeness to the camera per pixel, laid out like the image (larger is nearer),
        # for showing the nearest of several layers worn at once.
        "depth_image": f"{layer_stem}_depth.png", **common, **sheet_colours(cfg["design"]),
        "animations": layer_animations}, indent=2))
    print(f"LAYER {layer_stem}: {packed.width}x{packed.height}", flush=True)
    return layer_stem


def write_outputs(cfg, frames, info, sheets, gifs, pool):
    """The base sheet and JSON, each layer's sheet, depth image and JSON, and the review GIFs."""
    sheets, gifs = Path(sheets), Path(gifs)
    sheets.mkdir(parents=True, exist_ok=True)
    gifs.mkdir(parents=True, exist_ok=True)
    sprite, cam = cfg["sprite"], cfg["camera"]
    size, stem = sprite["size"], sprite["name"]
    fps = {name: entry["fps"] for name, entry in info.items()}
    clips = [c["name"] for c in cfg["clips"]]
    layer_names = [layer["name"] for layer in cfg["design"].get("layers", [])]
    gif_jobs = pool.imap_unordered(write_gif, gif_tasks(
        cfg, frames, fps, gifs, clips, sprite["directions"], layer_names, LAYER_GIF_CLIPS))

    pixels_per_unit = size / cam["ortho_scale"]
    anchor_y = 0.5 + cam["target_z"] * math.cos(math.radians(cam["elevation_deg"])) / cam["ortho_scale"]
    common = {
        "frame_size": [size, size],
        "anchor": [size // 2, round(size * anchor_y)], "projection": "2:1 isometric",
        "pixels_per_world_unit": round(pixels_per_unit, 3),
    }
    colours = sheet_colours(cfg["design"])

    # Layers: gear sheets drawn over this one in the game.
    layers = {}
    for lname in layer_names:
        layers[lname] = write_layer(cfg, fps, frames, lname, sheets, common)

    sheet, animations, _ = build_sheet(cfg, fps, frames, "base")
    full = sheet.size
    sheet, animations = pack(sheet, animations, size)  # trimmed frames, each at ox, oy in its cell
    sheet.save(sheets / f"{stem}.png", optimize=True)
    data = np.array(sheet)
    used = np.unique(data[data[..., 3] > 0][:, :3], axis=0)
    (sheets / f"{stem}.json").write_text(json.dumps({
        "character_id": cfg.get("character_id"),
        "image": f"{stem}.png", **common,
        "move_speed_world_units_per_s": {
            k: info[k]["move_speed"] for k in clips if info[k]["move_speed"] > 0},
        "palette": ["#%02x%02x%02x" % tuple(int(v) for v in c) for c in used],
        # For recolouring in the game: each material's bands and each variant's replacements.
        **colours,
        # Gear sheets drawn over this one: layer name -> sheet stem.
        **({"layers": layers} if layers else {}),
        "animations": animations,
        "state_machine": cfg["state_machine"],
        "credits": "Motion: Universal Animation Library by Quaternius (CC0)"}, indent=2))
    print(f"SHEET {stem}: {sheet.width}x{sheet.height} (packed from {full[0]}x{full[1]}), "
          f"{len(used)} colors", flush=True)
    for _ in gif_jobs:  # wait for the GIFs
        pass


def write_previews(cfg, frames, info, gifs, clips, directions, layers, pool):
    """Review GIFs only, for the chosen clips, directions and layers; no sheets."""
    gifs = Path(gifs)
    gifs.mkdir(parents=True, exist_ok=True)
    fps = {name: entry["fps"] for name, entry in info.items()}
    tasks = gif_tasks(cfg, frames, fps, gifs, clips, directions, layers)
    for _ in pool.imap_unordered(write_gif, tasks):
        pass
    return [task[0] for task in tasks]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--passes", required=True, help="folder of Blender passes")
    ap.add_argument("--out", required=True, help="folder for the sheet and JSON")
    ap.add_argument("--gifs", help="folder for the per-animation GIFs (default: --out)")
    args = ap.parse_args()
    cfg = load_render_config(args.config)
    passes = Path(args.passes)
    info = json.loads((passes / "clips.json").read_text())
    units = ["base"] + [layer["name"] for layer in cfg["design"].get("layers", [])]
    tasks = [(str(passes), unit, clip["name"], direction, clip["frames"], None, None)
             for clip in cfg["clips"] for direction in cfg["sprite"]["directions"] for unit in units]
    with make_pool(cfg) as pool:
        frames = dict(pool.imap_unordered(reduce_unit, tasks, chunksize=4))
        write_outputs(cfg, frames, info, args.out, args.gifs or args.out, pool)


if __name__ == "__main__":
    main()
