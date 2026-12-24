#!/usr/bin/env python
"""Read, validate, and resolve data/landscape.toml with its designs and palette.

  .venv/bin/python scripts/landscape_data.py validate
  .venv/bin/python scripts/landscape_data.py list
  .venv/bin/python scripts/landscape_data.py show prp_004

This module has no third-party imports, so Blender's Python can use it too.
"""
import argparse
import ast
import json
import re
import sys
import tomllib
from functools import lru_cache
from pathlib import Path

from character_data import DEFAULT_INK, HEX_PATTERN, RENDER_FILE, ROOT, expand_ramp, load_look

LANDSCAPE_FILE = ROOT / "data" / "landscape.toml"
PALETTE_FILE = ROOT / "data" / "landscape" / "palette.toml"
DESIGNS = ROOT / "data" / "landscape" / "designs"
KIT = Path(__file__).resolve().parent / "kit" / "landscape"
ID_PATTERN = re.compile(r"^(gnd|prp|str)_\d{3}$")
ATLAS_PATTERN = re.compile(r"^[a-z][a-z0-9_]*$")
STATES = ("design", "build", "done")
GROUND_ATLAS = "ground"
# What a piece of furniture is for, which the game goes by, whatever its shape: a hearth burns,
# a bed is slept in, a chest opens, stools, benches and chairs are sat on (chairs have a back).
FURNITURE = ("table", "desk", "chair", "stool", "bench", "bed", "hearth", "chest", "shelf",
             "counter", "hanging", "candles", "wall")
# Atlases a map (`paint`) or the game (the kinds of rock) may repaint piece by piece: they tell the game their materials.
PAINTED_ATLASES = ("interior", "furnishings", "rocks")


def kind_of(aid):
    """ground for gnd_ swatches, otherwise sprite (props now, structures later)."""
    return "ground" if aid.startswith("gnd_") else "sprite"


@lru_cache(maxsize=1)
def generators():
    """Generator names, read from the @generator("name") tags in kit/landscape/ (no Blender)."""
    found = set()
    for path in sorted(KIT.glob("*.py")):
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, ast.FunctionDef):
                for tag in node.decorator_list:
                    if (isinstance(tag, ast.Call) and getattr(tag.func, "id", None) == "generator"
                            and tag.args and isinstance(tag.args[0], ast.Constant)):
                        found.add(tag.args[0].value)
    return found


def pixels_per_unit():
    """The pixel scale shared with the characters: their frame size over their ortho scale."""
    render = tomllib.loads(RENDER_FILE.read_text())
    return render["sprite"]["size"] / render["camera"]["ortho_scale"]


def load(path=LANDSCAPE_FILE):
    data = tomllib.loads(Path(path).read_text())
    data.setdefault("landscape", {})
    data["palette"] = tomllib.loads(PALETTE_FILE.read_text()).get("materials", {})
    data["look"] = load_look()
    return data


def read_design(aid):
    path = DESIGNS / f"{aid}.toml"
    return tomllib.loads(path.read_text()) if path.exists() else None


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def material_ramp(entry):
    ramp = entry.get("ramp")
    return list(ramp) if ramp is not None else expand_ramp(entry["color"])


def validate_palette(palette):
    errors = []
    for name, entry in palette.items():
        where = f"palette {name}"
        ramp, color = entry.get("ramp"), entry.get("color")
        if ramp is not None:
            if not (isinstance(ramp, list) and len(ramp) == 4
                    and all(HEX_PATTERN.match(str(c)) for c in ramp)):
                errors.append(f"{where}: ramp must be four #rrggbb colours, dark to light")
        elif not HEX_PATTERN.match(str(color)):
            errors.append(f"{where}: needs ramp = [four colours] or color = \"#rrggbb\"")
        for field in ("grain", "grain_scale"):
            if field in entry and not is_number(entry[field]):
                errors.append(f"{where}: {field} must be a number")
    return errors


def validate_design(aid, design, palette):
    where = f"design {aid}"
    if design is None:
        return [f"{where}: data/landscape/designs/{aid}.toml is missing"]
    errors = []
    if design.get("generator") not in generators():
        errors.append(f"{where}: generator must be one of {sorted(generators())}")
    materials = design.get("materials", {})
    if not materials:
        errors.append(f"{where}: needs a [materials] table of role = palette material")
    for role, name in materials.items():
        if name not in palette:
            errors.append(f"{where}: material {role} uses {name!r}, which is not in palette.toml")
    for name, value in design.get("params", {}).items():
        ok = is_number(value) or (isinstance(value, list) and len(value) == 2
                                  and all(is_number(v) for v in value) and value[0] <= value[1])
        if not ok:
            errors.append(f"{where}: param {name} must be a number or [low, high]")
    if "collision_radius" in design and not (is_number(design["collision_radius"])
                                             and design["collision_radius"] > 0):
        errors.append(f"{where}: collision_radius must be a positive number of metres")
    if design.get("decor") and "collision_radius" in design:
        errors.append(f"{where}: decor is painted into the ground and cannot have a collision")
    box = design.get("collision_box")
    if box is not None and not (isinstance(box, list) and len(box) == 2
                                and all(is_number(v) and v > 0 for v in box)):
        errors.append(f"{where}: collision_box must be [along x, along y] in metres")
    if box is not None and "collision_radius" in design:
        errors.append(f"{where}: give collision_radius or collision_box, not both")
    if design.get("furniture") not in (None, *FURNITURE):
        errors.append(f"{where}: furniture must be one of {', '.join(FURNITURE)}")
    structure = design.get("structure")
    if structure is not None:
        fp = structure.get("footprint")
        if not (isinstance(fp, list) and len(fp) == 2 and all(isinstance(v, int) and v > 0 for v in fp)):
            errors.append(f"{where}: [structure] footprint must be [cells along x, cells along y]")
        if structure.get("collide", "footprint") not in ("footprint", "parts"):
            errors.append(f"{where}: [structure] collide must be \"footprint\" (block the whole footprint) or \"parts\" (block its walls and dressing)")
    states = design.get("states")
    if states is not None:
        if not isinstance(states, dict) or not states:
            errors.append(f"{where}: [states.<name>] tables must name at least one state")
        else:
            for name, table in states.items():
                for key, value in table.items():
                    if key == "blocks_movement":
                        if not isinstance(value, bool):
                            errors.append(f"{where}: state {name} blocks_movement must be true or false")
                    elif not is_number(value):
                        errors.append(f"{where}: state {name} sets {key}, which must be a number")
            if design.get("default_state", next(iter(states))) not in states:
                errors.append(f"{where}: default_state must be one of {sorted(states)}")
    if design.get("deck") and (design.get("decor") or "collision_radius" in design):
        errors.append(f"{where}: a deck is painted into the ground and walked on; it cannot "
                      "also be decor or have a collision")
    return errors


def validate(data):
    errors = validate_palette(data["palette"])
    defaults = data.get("defaults", {})
    for field in ("seeds", "yaws", "supersample", "outline_depth_m", "shadow_color",
                  "shadow_opacity", "swatch_size"):
        if field not in defaults:
            errors.append(f"landscape.toml: [defaults] needs {field}")
    names = {}
    for aid, entry in data["landscape"].items():
        where = f"asset {aid}"
        if not ID_PATTERN.match(aid):
            errors.append(f"{where}: id must look like prp_001 (gnd_, prp_ or str_)")
        for field in ("name", "prompt"):
            if not str(entry.get(field, "")).strip():
                errors.append(f"{where}: {field} is required")
        if entry.get("name") in names:
            errors.append(f"{where}: name also used by {names[entry['name']]}")
        names[entry.get("name")] = aid
        if entry.get("state") not in STATES:
            errors.append(f"{where}: state must be one of {', '.join(STATES)}")
        if not ATLAS_PATTERN.match(str(entry.get("atlas", ""))):
            errors.append(f"{where}: atlas must be a lowercase name such as flora")
        elif (entry["atlas"] == GROUND_ATLAS) != (kind_of(aid) == "ground"):
            errors.append(f"{where}: ground swatches (gnd_) use atlas \"{GROUND_ATLAS}\", "
                          "and nothing else may")
        seeds = entry.get("seeds", defaults.get("seeds"))
        if not (isinstance(seeds, int) and 1 <= seeds <= 16):
            errors.append(f"{where}: seeds must be a whole number from 1 to 16")
        yaws = entry.get("yaws", defaults.get("yaws"))
        if not (isinstance(yaws, list) and yaws and all(is_number(y) for y in yaws)):
            errors.append(f"{where}: yaws must be a list of angles in degrees")
        if entry.get("state") != "design":
            errors += validate_design(aid, read_design(aid), data["palette"])
    return errors


def errors_for(errors, aid):
    return [e for e in errors if e.startswith((f"asset {aid}:", f"design {aid}:"))
            or not e.startswith(("asset ", "design "))]


def resolve(data, aid):
    """Everything one asset's render and export need, as plain JSON-ready data."""
    entry, defaults, look = data["landscape"][aid], data["defaults"], data["look"]
    design = read_design(aid)
    palette = data["palette"]
    used = sorted(set(design["materials"].values()))
    ramps = {name: material_ramp(palette[name]) for name in used}
    ramps["ink"] = DEFAULT_INK
    ground = kind_of(aid) == "ground"
    return {
        "id": aid,
        "kind": kind_of(aid),
        "name": entry["name"],
        "atlas": entry["atlas"],
        "generator": design["generator"],
        "decor": bool(design.get("decor", False)),
        "deck": bool(design.get("deck", False)),
        "collision_radius": design.get("collision_radius"),
        "fade_behind": bool(design.get("fade_behind", False)),
        "outline_drawn": design.get("outline", True),  # true, false, or "inside"
        "params": design.get("params", {}),
        # Text and list settings for the generator (which wall a door is on, ...).
        "options": design.get("options", {}),
        # Named states, each a set of parameter overrides; [""] when the asset has none.
        "states": {name: {k: v for k, v in table.items() if k != "blocks_movement"}
                   for name, table in design.get("states", {}).items()} or {"": {}},
        # Asset metadata that goes to the game as it is.
        "extra": {key: value for key, value in {
            "furniture": design.get("furniture"),
            "materials": design["materials"] if entry["atlas"] in PAINTED_ATLASES else None,
            "collision_box": design.get("collision_box"),
            "structure": design.get("structure"),
            "default_state": design.get("default_state", next(iter(design["states"])))
            if design.get("states") else None,
            "states": {name: {"blocks_movement": table.get("blocks_movement", True)}
                       for name, table in design["states"].items()}
            if design.get("states") else None,
        }.items() if value is not None},
        "roles": design["materials"],
        "ramps": ramps,
        # Grain noise does not repeat, so a ground swatch would show seams: none for ground.
        "grain": {name: {"strength": 0.0 if ground else palette[name].get("grain", 0.0),
                         "scale": palette[name].get("grain_scale", 20.0),
                         "stretch": palette[name].get("stretch", [1.0, 1.0, 1.0])}
                  for name in used},
        "seeds": [1] if ground else list(range(1, entry.get("seeds", defaults["seeds"]) + 1)),
        "yaws": [0] if ground else entry.get("yaws", defaults["yaws"]),
        "swatch_size": defaults["swatch_size"],
        "supersample": defaults["supersample"],
        "outline_depth_m": design.get("outline_depth_m", defaults["outline_depth_m"]),
        "shadow_color": defaults["shadow_color"],
        "pixels_per_unit": pixels_per_unit(),
        "camera": look["camera"],
        "light": look["light"],
        "outline": look["outline"],
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("command", choices=["validate", "list", "show"])
    ap.add_argument("id", nargs="?")
    args = ap.parse_args()
    data = load()
    errors = validate(data)
    if errors:
        print("\n".join(f"ERROR {e}" for e in errors))
        sys.exit(1)
    if args.command == "validate":
        print(f"OK: {len(data['landscape'])} landscape asset(s) valid")
    elif args.command == "list":
        for aid, entry in sorted(data["landscape"].items()):
            print(f"{aid}  {entry['name']:<14} {entry['atlas']:<8} {entry['state']}")
    else:
        if args.id not in data["landscape"]:
            raise SystemExit(f"unknown asset {args.id!r}")
        print(json.dumps(resolve(data, args.id), indent=2))


if __name__ == "__main__":
    main()
