#!/usr/bin/env python
"""Pack a character sheet tightly: each frame trimmed to its pixels, identical frames stored
once, and the pieces packed in shelves.

A frame in the JSON keeps its place in the full cell: x, y, w, h is its rectangle in the
sheet, and ox, oy is where that rectangle sits inside the frame_size cell, so the cell's
anchor still lands on the character's ground point. Most of a cell is empty (all of it
around a small animal), so a packed sheet is a fraction of the size, decoded and on disk.

export_rigged.py packs every sheet it builds. Run this file to repack existing sheets in
place (already packed ones are repacked the same way):

    .venv/bin/python scripts/sheet_pack.py output/characters/final/*.json
"""
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image

GAP = 1  # transparent pixels between pieces, so smoothing at small zooms never bleeds


def cell_image(sheet, frame, size):
    """One frame as a full size x size cell, from a packed or unpacked sheet."""
    cell = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    piece = sheet.crop((frame["x"], frame["y"], frame["x"] + frame["w"], frame["y"] + frame["h"]))
    cell.paste(piece, (frame.get("ox", 0), frame.get("oy", 0)))
    return cell


def pack(sheet, animations, size, width=2048, depth=None):
    """Returns the packed sheet and the animations with their frames' new rectangles.

    depth, an optional greyscale image laid out like the sheet (a layer's depth), is packed
    with the same rectangles and returned third."""
    pieces, where = [], {}  # unique pieces; frame (animation, index) -> piece number
    depth_rgba = depth.convert("RGBA") if depth is not None else None
    seen = {}
    for name, animation in animations.items():
        for index, frame in enumerate(animation["frames"]):
            cell = cell_image(sheet, frame, size)
            box = cell.getchannel("A").getbbox() or (0, 0, 1, 1)
            piece = cell.crop(box)
            far = None
            if depth is not None:
                far = cell_image(depth_rgba, frame, size).crop(box).getchannel("R")
            key = (hashlib.sha1(piece.tobytes() + (far.tobytes() if far else b"")).hexdigest(),
                   piece.size, box[:2])
            if key not in seen:
                seen[key] = len(pieces)
                pieces.append((piece, box[0], box[1], far))
            where[(name, index)] = seen[key]

    width = max(width, max(p[0].width for p in pieces) + GAP)
    order = sorted(range(len(pieces)), key=lambda i: -pieces[i][0].height)
    spots, x, y, shelf = {}, 0, 0, 0
    for i in order:
        piece = pieces[i][0]
        if x + piece.width > width:
            x, y, shelf = 0, y + shelf + GAP, 0
        spots[i] = (x, y)
        x += piece.width + GAP
        shelf = max(shelf, piece.height)
    packed = Image.new("RGBA", (width, y + shelf), (0, 0, 0, 0))
    packed_depth = Image.new("L", (width, y + shelf), 0) if depth is not None else None
    for i, (piece, _, _, far) in enumerate(pieces):
        packed.paste(piece, spots[i])
        if packed_depth is not None:
            packed_depth.paste(far, spots[i])

    result = {}
    for name, animation in animations.items():
        frames = []
        for index in range(len(animation["frames"])):
            i = where[(name, index)]
            piece, ox, oy, _ = pieces[i]
            frames.append({"x": spots[i][0], "y": spots[i][1], "w": piece.width, "h": piece.height,
                           "ox": ox, "oy": oy})
        result[name] = {**animation, "frames": frames}
    if depth is not None:
        return packed, result, packed_depth
    return packed, result


def repack(path):
    path = Path(path)
    data = json.loads(path.read_text())
    sheet_path = path.with_name(data["image"])
    sheet = Image.open(sheet_path).convert("RGBA")
    before = sheet.size
    packed, data["animations"] = pack(sheet, data["animations"], data["frame_size"][0])
    packed.save(sheet_path, optimize=True)
    path.write_text(json.dumps(data, indent=2))
    print(f"PACKED {path.stem}: {before[0]}x{before[1]} -> {packed.width}x{packed.height}", flush=True)


if __name__ == "__main__":
    for name in sys.argv[1:]:
        repack(name)
