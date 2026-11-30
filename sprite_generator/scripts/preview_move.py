#!/usr/bin/env python
"""Move the finished sprites across an isometric floor at their exported speed.

Writes <stem>_<clip>_demo.gif and reports how far the planted boot's pixels drift
on the map between frames (0 would be perfectly planted).

Run by build_character.py.
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

from sheet_pack import cell_image

# Unit ground direction for each facing, as (right, down) before the 2:1 squash.
R = math.sqrt(0.5)
SCREEN_DIR = {"s": (0, 1), "sw": (-R, R), "w": (-1, 0), "nw": (-R, -R),
              "n": (0, -1), "ne": (R, -R), "e": (1, 0), "se": (R, R)}
SOLE_COLOR = (0x17, 0x12, 0x1c)
FLOOR = (86, 112, 84)
GRID = (72, 96, 72)


def step_for(data, clip, direction):
    speed = data["move_speed_world_units_per_s"][clip]
    fps = data["animations"][f"{clip}_{direction}"]["fps"]
    per_frame = speed * data["pixels_per_world_unit"] / fps
    sx, sy = SCREEN_DIR[direction]
    return sx * per_frame, sy * per_frame * 0.5


def cell(sheet, frame):
    """A frame's full cell (sheets are packed: each frame is trimmed, at ox, oy in its cell)."""
    size = frame["cell"]
    out = np.zeros((size, size) + sheet.shape[2:], sheet.dtype)
    ox, oy = frame.get("ox", 0), frame.get("oy", 0)
    out[oy:oy + frame["h"], ox:ox + frame["w"]] = sheet[frame["y"]:frame["y"] + frame["h"],
                                                       frame["x"]:frame["x"] + frame["w"]]
    return out


def soles(pixels):
    """Centres of the dark boot-sole shapes in the lower part of a frame."""
    mask = (pixels[..., :3] == SOLE_COLOR).all(-1) & (pixels[..., 3] > 0)
    mask[:pixels.shape[0] * 3 // 5] = False
    count, _, stats, centres = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    return [centres[i] for i in range(1, count) if stats[i, cv2.CC_STAT_AREA] >= 3]


def planted_drift(sheet, data, clip, direction):
    """For each frame pair, the smallest map-space movement of any boot sole."""
    frames = data["animations"][f"{clip}_{direction}"]["frames"]
    step = np.array(step_for(data, clip, direction))
    drift = []
    for index in range(len(frames)):
        size = data["frame_size"][0]
        a = soles(cell(sheet, {**frames[index], "cell": size}))
        b = soles(cell(sheet, {**frames[(index + 1) % len(frames)], "cell": size}))
        if a and b:
            drift.append(min(np.linalg.norm(q + step - p) for p in a for q in b))
    return drift


def floor(width, height, tile=64):
    image = Image.new("RGB", (width, height), FLOOR)
    draw = ImageDraw.Draw(image)
    for offset in range(-height * 2, width + height * 2, tile):
        draw.line((offset, 0, offset + height * 2, height), fill=GRID)
        draw.line((offset, 0, offset - height * 2, height), fill=GRID)
    return image


def demo(sheet_image, data, clip, path):
    """Walk a closed loop: one loop-pair along each direction the sheet has."""
    size = data["frame_size"][0]
    order = ["se", "e", "ne", "n", "nw", "w", "sw", "s"]
    route = [d for d in order if f"{clip}_{d}" in data["animations"]]
    loops = 2
    paths, x, y = [], 0.0, 0.0
    for direction in route:
        frames = data["animations"][f"{clip}_{direction}"]["frames"]
        dx, dy = step_for(data, clip, direction)
        for index in range(len(frames) * loops):
            paths.append((direction, frames[index % len(frames)], x, y))
            x, y = x + dx, y + dy
    xs, ys = [p[2] for p in paths], [p[3] for p in paths]
    margin = 12
    width, height = int(max(xs) - min(xs)) + size + margin * 2, int(max(ys) - min(ys)) + size + margin * 2
    background = floor(width, height)
    shots = []
    for _, frame, px, py in paths:
        canvas = background.copy()
        sprite = cell_image(sheet_image, frame, size)
        spot = (round(px - min(xs)) + margin, round(py - min(ys)) + margin)
        canvas.paste(sprite, spot, sprite)
        shots.append(canvas.quantize(colors=255, dither=Image.Dither.NONE))
    fps = data["animations"][f"{clip}_se"]["fps"]
    shots[0].save(path, save_all=True, append_images=shots[1:], duration=round(1000 / fps), loop=0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet", required=True)
    ap.add_argument("--out", help="folder for the demo GIFs (default: next to the sheet)")
    ap.add_argument("--no-drift", action="store_true",
                    help="skip the boot-sole drift estimate, which only suits two feet")
    args = ap.parse_args()
    meta = Path(args.sheet)
    data = json.loads(meta.read_text())
    image = Image.open(meta.with_name(data["image"])).convert("RGBA")
    sheet = np.array(image)
    for clip in data["move_speed_world_units_per_s"]:
        values = []
        if not args.no_drift:
            for direction in (d for d in SCREEN_DIR if f"{clip}_{d}" in data["animations"]):
                values += planted_drift(sheet, data, clip, direction)
        if args.no_drift:
            pass  # many-legged bodies report their measured foot slip in the build log
        elif values:
            print(f"DRIFT {clip}: median {np.median(values):.2f}px, 90th percentile "
                  f"{np.percentile(values, 90):.2f}px, pairs {len(values)}", flush=True)
        else:
            print(f"DRIFT {clip}: no soles found to measure", flush=True)
        folder = Path(args.out) if args.out else meta.parent
        demo(image, data, clip, folder / f"{meta.stem}_{clip}_demo.gif")


if __name__ == "__main__":
    main()
