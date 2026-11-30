"""The character frame cache: finished frames kept between builds (used by build_character.py).

A build's work splits into units: one clip of the base model, or of one gear layer, in one
direction. Each unit's finished frames (the 128px images, plus depth for a layer) are kept
under output/characters/cache/<sheet name>/, named by a key: a hash of everything those
frames depend on. A build renders only the units whose key has no file, so changing one
animation re-renders that clip, and changing one layer re-renders that layer.

A key covers:
- the shared render settings: frame and render size, camera, light, outline, texture scale,
  follow swing, the body, the animation library and the Blender build;
- the code that renders and reduces frames: the render scripts, export_toon.py, the shared
  kit files, and the character's own form folder (kit/<form>/);
- the model without its colours: the design's parts and fields, without materials,
  variants and layers (a layer's render draws the base in the mask material);
- for a layer, that layer's own table;
- the clip's settings, and the idle clip's (combat clips are fitted to the idle stance);
- the colours the unit draws: its materials' bands and grain, plus any other material close
  enough in colour that the export's nearest-colour match could pick it.

Which materials a unit draws is read from the model in Blender (render_rigged.py writes
usage.json) and kept in the cache, keyed by the model and code, so later builds know it
before rendering. A changed colour therefore re-renders only the units that draw it.

Every clip is still solved in Blender whenever anything renders, so cached and fresh frames
come from the same poses. The cache is safe to delete; the next build fills it again.
"""
import hashlib
import json
import os
from pathlib import Path

import numpy as np

from character_data import MASK, ROOT

FORMAT = 1                      # bump to drop every cached frame after a format change
CACHE = ROOT / "output" / "characters" / "cache"
SCRIPTS = ROOT / "scripts"
RENDER_CODE = ("render_rigged.py", "render_guides.py", "render_toon.py", "foot_lock.py",
               "sword.py", "export_toon.py")
NEAR_COLOUR = 24                # RGB distance within which another material counts as near


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def file_digest(paths):
    h = hashlib.sha256()
    for path in paths:
        h.update(str(path.relative_to(ROOT) if path.is_relative_to(ROOT) else path).encode())
        h.update(path.read_bytes())
    return h.hexdigest()


def stamp(path):
    """A cheap fingerprint of a large file: its path, size and modification time."""
    path = Path(path).resolve()
    info = path.stat()
    return [str(path), info.st_size, info.st_mtime_ns]


def code_digest(form, blender):
    kit = SCRIPTS / "kit"
    files = [SCRIPTS / name for name in RENDER_CODE]
    files += sorted(kit.glob("*.py")) + sorted((kit / form).rglob("*.py"))
    return digest([FORMAT, file_digest(files), stamp(blender)])


def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


class FrameCache:
    def __init__(self, cfg, blender, root=CACHE):
        self.cfg = cfg
        self.folder = Path(root) / cfg["sprite"]["name"]
        design = cfg["design"]
        form = cfg["body"].get("form", "biped")
        shape = {k: v for k, v in design.items() if k not in ("materials", "variants", "layers")}
        self.common = digest({
            "code": code_digest(form, blender),
            "library": stamp(ROOT / cfg["library"]) if form == "biped" else None,
            "sprite": {k: cfg["sprite"][k] for k in ("size", "render_size")},
            "camera": cfg["camera"], "light": cfg["light"], "outline": cfg["outline"],
            "texture_scale": cfg["texture"]["scale"], "follow": cfg["follow"],
            "body": cfg["body"], "shape": shape,
        })
        self.layer_tables = {layer["name"]: layer for layer in design.get("layers", [])}
        self.clips = {clip["name"]: clip for clip in cfg["clips"]}
        self.usage = self._read_usage()

    # ----- which materials each unit draws ---------------------------------
    def _usage_path(self):
        return self.folder / f"usage.{self.common[:20]}.json"

    def _read_usage(self):
        path = self._usage_path()
        return json.loads(path.read_text()) if path.exists() else None

    def save_usage(self, usage):
        self.folder.mkdir(parents=True, exist_ok=True)
        for old in self.folder.glob("usage.*.json"):
            old.unlink()
        write_atomic(self._usage_path(), json.dumps(usage, indent=2).encode())
        self.usage = usage

    def _colours(self, used):
        """The ramps, grain and stretch of the named materials and of any material whose
        bands come near theirs, in palette order (the export breaks ties by that order)."""
        ramps, texture = self.cfg["ramps"], self.cfg["texture"]
        mine = np.array([rgb(c) for name in used if name in ramps for c in ramps[name]] or [(0, 0, 0)])
        keep = []
        for name, ramp in ramps.items():
            bands = np.array([rgb(c) for c in ramp])
            near = np.sqrt(((bands[:, None] - mine[None]) ** 2).sum(-1)).min() <= NEAR_COLOUR
            if name in used or near:
                keep.append([name, ramp, texture["strength"].get(name, 0.0),
                             texture.get("stretch", {}).get(name)])
        return keep

    # ----- keys and files ---------------------------------------------------
    def key(self, unit, clip):
        """The unit's key, or None when the materials it draws are not known yet."""
        if self.usage is None or (unit != "base" and unit not in self.usage["layers"]):
            return None
        if unit == "base":
            used, table = self.usage["base"], None
        else:
            used, table = self.usage["layers"][unit] + [MASK], self.layer_tables[unit]
        return digest({"common": self.common, "unit": unit, "layer": table,
                       "clip": self.clips[clip], "idle": self.clips.get("idle"),
                       "colours": self._colours(used)})[:24]

    def path(self, unit, clip, direction, key):
        return self.folder / unit / f"{clip}.{direction}.{key}.npz"

    def lookup(self, unit, clip, direction):
        """The unit's cache file if it holds current frames, else None."""
        key = self.key(unit, clip)
        if key is None:
            return None
        path = self.path(unit, clip, direction, key)
        return path if path.exists() else None

    def target(self, unit, clip, direction):
        """Where the unit's frames go; older files for the same unit are removed."""
        key = self.key(unit, clip)
        folder = self.folder / unit
        folder.mkdir(parents=True, exist_ok=True)
        path = self.path(unit, clip, direction, key)
        for old in folder.glob(f"{clip}.{direction}.*.npz"):
            if old != path:
                old.unlink()
        return path


def write_atomic(path, data):
    temporary = path.with_name(f".{path.name}.{os.getpid()}")
    temporary.write_bytes(data)
    temporary.replace(path)


def save_frames(path, frames, depth=None, info=None):
    """frames: (n, size, size, 4) uint8; depth: (n, size, size) uint8 for a layer; info: the
    clip's measurements from Blender (kept with the base's frames)."""
    arrays = {"frames": frames}
    if depth is not None:
        arrays["depth"] = depth
    if info is not None:
        arrays["info"] = np.array(json.dumps(info))
    temporary = path.with_name(f".{path.stem}.{os.getpid()}.npz")
    np.savez_compressed(temporary, **arrays)
    temporary.replace(path)


def load_frames(path):
    with np.load(path) as data:
        depth = data["depth"] if "depth" in data else None
        info = json.loads(str(data["info"])) if "info" in data else None
        return data["frames"], depth, info
