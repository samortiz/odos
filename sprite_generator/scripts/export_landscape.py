#!/usr/bin/env python
"""Turn landscape render passes into sprites, pack the atlases, and draw contact sheets.

Run by build_landscape.py. Three steps, each usable alone:

  export   passes -> output/landscape/assets/<id>/: one sprite and one shadow per variant,
           cropped to what they cover, and asset.json with their anchors; or, for a ground
           swatch, swatch.png holding each pixel's material slot and band
  pack     every built asset -> output/landscape/final/<atlas>.png and .json, plus index.json
  review   output/landscape/review/<id>.png: every variant on grass, beside the Explorer
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from export_toon import Palette, load_passes, reduce_passes
from landscape_data import ROOT, load, pixels_per_unit

LANDSCAPE = ROOT / "output" / "landscape"
ASSETS = LANDSCAPE / "assets"     # per-asset sprites, kept between builds so atlases can repack
FINAL = LANDSCAPE / "final"       # atlases and JSON for the game
REVIEW = LANDSCAPE / "review"     # contact sheets for checking a build
ATLAS_WIDTH = 2048
GROUND = (86, 128, 56)            # the painted grass, for review sheets
EXPLORER = ROOT.parent / "public" / "assets" / "characters" / "chr_001_explorer"


def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def crop(image, anchor):
    """Crop to the opaque pixels, moving the anchor with them. None when nothing is left."""
    box = image.getbbox()
    if box is None:
        return None, None
    return image.crop(box), [anchor[0] - box[0], anchor[1] - box[1]]


def shadow_sprite(folder, name, meta, block, color):
    lit = np.array(Image.open(folder / f"{name}_shd_lit.png").convert("L"), dtype=np.float32)
    dark = (lit < meta["shadow_lit"]).astype(np.float32)
    h, w = meta["height"], meta["width"]
    share = dark.reshape(h, block, w, block).mean((1, 3))
    alpha = np.where(share >= 0.5, 255, 0).astype(np.uint8)
    pixels = np.zeros((h, w, 4), dtype=np.uint8)
    pixels[..., :3] = rgb(color)
    pixels[..., 3] = alpha
    return Image.fromarray(pixels, "RGBA")


def export(cfg, passes, out):
    """Reduce every variant's passes into a cropped sprite and shadow; write asset.json."""
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.png"):
        old.unlink()
    palette = Palette({"ramps": cfg["ramps"], "outline": cfg["outline"]})
    metas = []
    for path in sorted(passes.glob("variants_*.json")):
        metas += json.loads(path.read_text())
    metas.sort(key=lambda m: (m["seed"], m["yaw"], m.get("state", "")))
    variants = []
    for meta in metas:
        name = meta["name"]
        source, depth, lit = load_passes(passes, f"{name}_obj", palette)
        sprite = reduce_passes(source, depth, lit, meta["width"], meta["height"], palette,
                               meta["depth_threshold"], outline=cfg["outline_drawn"])
        block = source.shape[1] // meta["width"]
        shadow = shadow_sprite(passes, name, meta, block, cfg["shadow_color"])
        sprite, anchor = crop(sprite, meta["anchor"])
        if sprite is None:
            raise SystemExit(f"{cfg['id']} {name}: the model rendered no pixels")
        sprite.save(out / f"{name}.png")
        entry = {"name": name, "seed": meta["seed"], "yaw": meta["yaw"], "anchor": anchor}
        if meta.get("state"):
            entry["state"] = meta["state"]
        shadow, shadow_anchor = crop(shadow, meta["anchor"])
        if shadow is not None:
            shadow.save(out / f"{name}_shadow.png")
            entry["shadow_anchor"] = shadow_anchor
        variants.append(entry)
    extra = dict(cfg.get("extra", {}))
    model = next((m.get("model") for m in metas if m.get("model")), {}) or {}
    if "doors" in model and "structure" in extra:
        # Door points in game coordinates at yaw 0: the game's +y is the render's -y.
        extra["structure"] = {**extra["structure"], "doors": [
            {"x": round(x, 3), "y": round(-y, 3), "in": [round(ix, 3), round(-iy, 3)]}
            for x, y, ix, iy in model["doors"]]}
    elif "doors" in model:
        # A stair, a ladder, a grate: the same, on the prop itself.
        extra["doors"] = [{"x": round(x, 3), "y": round(-y, 3), "in": [round(ix, 3), round(-iy, 3)]}
                          for x, y, ix, iy in model["doors"]]
    if "boxes" in model and "structure" in extra and extra["structure"].get("collide") == "parts":
        # Its solid parts as boxes [x0, y0, x1, y1] (game coordinates at yaw 0), which it
        # blocks with instead of its footprint.
        st = {k: v for k, v in extra["structure"].items() if k != "collide"}
        extra["structure"] = {**st, "boxes": [
            [round(x0, 3), round(-y1, 3), round(x1, 3), round(-y0, 3)] for x0, y0, x1, y1 in model["boxes"]]}
    elif "structure" in extra and "collide" in extra["structure"]:
        extra["structure"] = {k: v for k, v in extra["structure"].items() if k != "collide"}
    if "circles" in model and "structure" in extra:
        # The rock's feet as circles (game coordinates at yaw 0), for collision and sorting.
        extra["structure"] = {**extra["structure"], "circles": [
            [round(x, 3), round(-y, 3), round(r, 3)] for x, y, r in model["circles"] if r > 0.3]}
    if "chimneys" in model and "structure" in extra:
        # Chimney flues (game coordinates at yaw 0, and height in metres), where smoke starts.
        extra["structure"] = {**extra["structure"], "chimneys": [
            [round(x, 3), round(-y, 3), round(z, 3)] for x, y, z in model["chimneys"]]}
    info = {"id": cfg["id"], "name": cfg["name"], "atlas": cfg["atlas"], "extra": extra,
            "decor": cfg["decor"], "deck": cfg.get("deck", False),
            "collision_radius": cfg["collision_radius"],
            "fade_behind": cfg["fade_behind"], "variants": variants}
    (out / "asset.json").write_text(json.dumps(info, indent=2))
    return info


def export_swatch(cfg, passes, out):
    """A ground swatch as indices: red = slot * 4 + band, where slot indexes the swatch's
    materials. The game colours it from the palette, so it can shift bands for hills and
    swap ramps (wet sand, seasons) without new art."""
    out.mkdir(parents=True, exist_ok=True)
    palette = Palette({"ramps": cfg["ramps"], "outline": cfg["outline"]})
    meta = json.loads(next(passes.glob("variants_*.json")).read_text())[0]
    source, depth, lit = load_passes(passes, f"{meta['name']}_obj", palette)
    labels = reduce_passes(source, depth, lit, meta["width"], meta["height"], palette, 255,
                           outline=False, as_labels=True)
    if (labels < 2).any():
        raise SystemExit(f"{cfg['id']}: the swatch has gaps; the ground must cover the frame")
    index = (labels - 2).astype(np.uint8)
    pixels = np.zeros(index.shape + (3,), dtype=np.uint8)
    pixels[..., 0] = index
    Image.fromarray(pixels, "RGB").save(out / "swatch.png")
    slots = [name for name in palette.names if name != "ink"]
    info = {"id": cfg["id"], "name": cfg["name"], "kind": "ground", "atlas": cfg["atlas"],
            "width": meta["width"], "height": meta["height"], "slots": slots}
    (out / "asset.json").write_text(json.dumps(info, indent=2))
    return info


def swatch_colours(info, ramps, assets=ASSETS):
    index = np.array(Image.open(assets / info["id"] / "swatch.png"))[..., 0]
    table = np.array([rgb(c) for name in info["slots"] for c in ramps[name]], dtype=np.uint8)
    return Image.fromarray(table[index], "RGB")


def review_swatch(info, ramps, out=REVIEW, scale=2):
    """The swatch repeated 3 x 2, so seams would show."""
    out.mkdir(parents=True, exist_ok=True)
    tile = swatch_colours(info, ramps)
    sheet = Image.new("RGB", (tile.width * 3, tile.height * 2))
    for i in range(3):
        for j in range(2):
            sheet.paste(tile, (i * tile.width, j * tile.height))
    sheet.resize((sheet.width * scale, sheet.height * scale), Image.NEAREST).save(
        out / f"{info['id']}.png")


def palette_ramps(data):
    from landscape_data import material_ramp
    return {name: material_ramp(entry) for name, entry in data["palette"].items()}


def pack_ground(data, infos, assets, final):
    """Swatch images and ground.json: each swatch's slots, every palette ramp, and the light."""
    import shutil
    swatches = {}
    for info in infos:
        shutil.copyfile(assets / info["id"] / "swatch.png", final / f"{info['id']}.png")
        swatches[info["id"]] = {"name": info["name"], "image": f"{info['id']}.png",
                                "w": info["width"], "h": info["height"], "slots": info["slots"]}
    light = data["look"]["light"]["direction"]
    (final / "ground.json").write_text(json.dumps({
        "swatches": swatches, "ramps": palette_ramps(data),
        "bands": data["look"]["light"]["bands"],
        # In game coordinates: the game's +y is the render's -y.
        "light": [light[0], -light[1], light[2]]}, indent=1))
    print(f"GROUND: {len(swatches)} swatch(es)", flush=True)


def shelf_pack(images, width):
    """Place images left to right in rows, tallest first. Returns positions and the height."""
    order = sorted(range(len(images)), key=lambda i: (-images[i].height, -images[i].width))
    positions = [None] * len(images)
    x = y = row = 0
    for i in order:
        w, h = images[i].size
        if x + w > width:
            x, y, row = 0, y + row + 1, 0
        positions[i] = (x, y)
        x += w + 1
        row = max(row, h)
    return positions, y + row


def pack(data, assets=ASSETS, final=FINAL):
    """Pack every built asset into its atlas. Assets never built are left out."""
    final.mkdir(parents=True, exist_ok=True)
    atlases = {}
    for aid, entry in sorted(data["landscape"].items()):
        info_path = assets / aid / "asset.json"
        if info_path.exists():
            info = json.loads(info_path.read_text())
            info["name"], info["atlas"] = entry["name"], entry["atlas"]
            atlases.setdefault(entry["atlas"], []).append(info)
    ground = atlases.pop("ground", [])
    keep = set(atlases) | {"index", "ground"} | {info["id"] for info in ground}
    for old in final.glob("*"):
        if old.suffix in (".png", ".json") and old.stem not in keep:
            old.unlink()
    defaults = data["defaults"]
    ppu = round(pixels_per_unit(), 3)
    if ground:
        pack_ground(data, ground, assets, final)
    for atlas, infos in atlases.items():
        images, slots = [], []
        for info in infos:
            for variant in info["variants"]:
                folder = assets / info["id"]
                images.append(Image.open(folder / f"{variant['name']}.png"))
                slots.append((info["id"], variant["name"], "sprite"))
                if "shadow_anchor" in variant:
                    images.append(Image.open(folder / f"{variant['name']}_shadow.png"))
                    slots.append((info["id"], variant["name"], "shadow"))
        # Roughly square, as wide as the widest sprite, at most ATLAS_WIDTH.
        area = sum((i.width + 1) * (i.height + 1) for i in images)
        width = min(ATLAS_WIDTH, max(max(i.width for i in images), int((area * 1.15) ** 0.5)))
        positions, height = shelf_pack(images, width)
        sheet = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        rects = {}
        for image, (x, y), slot in zip(images, positions, slots):
            sheet.paste(image, (x, y))
            rects[slot] = {"x": x, "y": y, "w": image.width, "h": image.height}
        sheet.save(final / f"{atlas}.png", optimize=True)
        assets_json = {}
        for info in infos:
            variants = []
            for v in info["variants"]:
                item = {"seed": v["seed"], "yaw": v["yaw"],
                        **rects[(info["id"], v["name"], "sprite")], "anchor": v["anchor"]}
                if v.get("state"):
                    item["state"] = v["state"]
                if "shadow_anchor" in v:
                    item["shadow"] = {**rects[(info["id"], v["name"], "shadow")],
                                      "anchor": v["shadow_anchor"]}
                variants.append(item)
            assets_json[info["id"]] = {
                "name": info["name"], "decor": info["decor"],
                "deck": info.get("deck", False),
                "collision_radius": info["collision_radius"],
                "fade_behind": info["fade_behind"], **info.get("extra", {}),
                "variants": variants}
        (final / f"{atlas}.json").write_text(json.dumps({
            "atlas": atlas, "image": f"{atlas}.png", "projection": "2:1 isometric",
            "pixels_per_world_unit": ppu, "assets": assets_json}, indent=1))
        print(f"ATLAS {atlas}: {width}x{height}, {len(infos)} asset(s), {len(images)} sprites",
              flush=True)
    (final / "index.json").write_text(json.dumps({
        "atlases": sorted(f"{a}.json" for a in atlases),
        "ground": "ground.json" if ground else None,
        "shadow_opacity": defaults["shadow_opacity"],
        "pixels_per_world_unit": ppu}, indent=1))


def explorer_frame():
    """The Explorer's first idle frame facing south, for scale. None if the sheet is missing."""
    meta_path = EXPLORER.with_suffix(".json")
    if not meta_path.exists():
        return None, None
    meta = json.loads(meta_path.read_text())
    rect = meta["animations"]["idle_s"]["frames"][0]
    sheet = Image.open(EXPLORER.with_suffix(".png"))
    frame = sheet.crop((rect["x"], rect["y"], rect["x"] + rect["w"], rect["y"] + rect["h"]))
    return frame, meta["anchor"]


def review(info, assets=ASSETS, out=REVIEW, opacity=0.35, scale=2):
    """Every variant on grass, with its shadow, and the Explorer beside the first for scale."""
    out.mkdir(parents=True, exist_ok=True)
    folder = assets / info["id"]
    cells = []
    for v in info["variants"]:
        sprite = Image.open(folder / f"{v['name']}.png")
        shadow = Image.open(folder / f"{v['name']}_shadow.png") if "shadow_anchor" in v else None
        cells.append((sprite, v["anchor"], shadow, v.get("shadow_anchor")))
    hero, hero_anchor = explorer_frame()
    pad = 12
    shadows = [(s, sa) for _, _, s, sa in cells if s is not None]
    left = max([a[0] for _, a, _, _ in cells] + [sa[0] for _, sa in shadows])
    right = max([c.width - a[0] for c, a, _, _ in cells] + [s.width - sa[0] for s, sa in shadows])
    up = max([a[1] for _, a, _, _ in cells] + [sa[1] for _, sa in shadows])
    down = max([c.height - a[1] for c, a, _, _ in cells] + [s.height - sa[1] for s, sa in shadows])
    if hero is not None:
        up = max(up, hero_anchor[1])
    cell_w, cell_h = left + right + pad, up + down + pad
    columns = min(len(cells), max(1, 1200 // cell_w))
    rows = -(-len(cells) // columns)
    hero_w = hero.width if hero is not None else 0
    canvas = Image.new("RGBA", (cell_w * columns + hero_w + pad, cell_h * rows), GROUND + (255,))
    for i, (sprite, anchor, shadow, shadow_anchor) in enumerate(cells):
        ox = (i % columns) * cell_w + pad // 2 + left
        oy = (i // columns) * cell_h + pad // 2 + up
        if shadow is not None:
            faded = shadow.copy()
            faded.putalpha(shadow.getchannel("A").point(lambda a: round(a * opacity)))
            canvas.alpha_composite(faded, (ox - shadow_anchor[0], oy - shadow_anchor[1]))
        canvas.alpha_composite(sprite, (ox - anchor[0], oy - anchor[1]))
    if hero is not None:
        canvas.alpha_composite(hero, (cell_w * columns + pad // 2,
                                      pad // 2 + up - hero_anchor[1]))
    canvas = canvas.resize((canvas.width * scale, canvas.height * scale), Image.NEAREST)
    canvas.convert("RGB").save(out / f"{info['id']}.png")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["export", "pack", "review"])
    ap.add_argument("--config", help="resolved asset config (export)")
    ap.add_argument("--passes", help="folder of render passes (export)")
    ap.add_argument("--id", help="asset id (review)")
    args = ap.parse_args()
    data = load()
    if args.command == "export":
        cfg = json.loads(Path(args.config).read_text())
        if cfg["kind"] == "ground":
            review_swatch(export_swatch(cfg, Path(args.passes), ASSETS / cfg["id"]),
                          palette_ramps(data))
        else:
            info = export(cfg, Path(args.passes), ASSETS / cfg["id"])
            review(info, opacity=data["defaults"]["shadow_opacity"])
    elif args.command == "pack":
        pack(data)
    else:
        info = json.loads((ASSETS / args.id / "asset.json").read_text())
        if info.get("kind") == "ground":
            review_swatch(info, palette_ramps(data))
        else:
            review(info, opacity=data["defaults"]["shadow_opacity"])


if __name__ == "__main__":
    main()
