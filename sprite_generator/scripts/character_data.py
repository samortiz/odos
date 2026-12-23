#!/usr/bin/env python
"""Read, validate, and resolve data/pipeline.toml with data/render.toml.

  .venv/bin/python scripts/character_data.py validate
  .venv/bin/python scripts/character_data.py list
  .venv/bin/python scripts/character_data.py show chr_001

This module has no third-party imports, so Blender's Python can use it too.
"""
import argparse
import colorsys
import json
import re
import sys
import tomllib
from pathlib import Path

from kit.catalog import forms  # what each body form's kit folder offers

ROOT = Path(__file__).resolve().parents[1]
PIPELINE_FILE = ROOT / "data" / "pipeline.toml"
RENDER_FILE = ROOT / "data" / "render.toml"
LOOK_FILE = ROOT / "data" / "look.toml"
BODIES_FILE = ROOT / "data" / "bodies.toml"
DESIGNS = ROOT / "data" / "designs"
RENDER_SECTIONS = ("sprite", "camera", "light", "outline", "texture", "follow", "animation",
                   "animation_sets")
DEFAULT_INK = ["#17121c", "#17121c", "#241b28", "#2f2433"]
ID_PATTERN = re.compile(r"^chr_\d{3}$")
HEX_PATTERN = re.compile(r"^#[0-9a-fA-F]{6}$")
LAYER_PATTERN = re.compile(r"^[a-z][a-z0-9_]*$")
# Layered gear: in a layer's render the base model is drawn in this material, so it still hides
# and shadows the gear, and export throws its pixels away (see export_toon.layer_frame).
MASK = "__mask"
MASK_RAMP = ["#ff00ff"] * 4
ANIMATION_MODES = {"locomotion", "armed", "draw", "sheathe", "combat", "smash", "strike", "ride", "lie", "procedural"}


def load_look(path=LOOK_FILE):
    """The look shared by characters and landscape: camera angle, light, outline, grain."""
    return tomllib.loads(Path(path).read_text())


def load(path=PIPELINE_FILE, render_path=RENDER_FILE):
    """Return the characters in the pipeline file merged with the shared render settings."""
    characters = tomllib.loads(Path(path).read_text())
    render = tomllib.loads(Path(render_path).read_text())
    look = load_look()
    misplaced = sorted(set(characters) & set(render))
    if misplaced:
        raise SystemExit(f"{Path(path).name} and {Path(render_path).name} both define: "
                         f"{', '.join(misplaced)}")
    # render.toml adds the character framing to look.toml's camera; nothing else may overlap.
    camera = render.pop("camera", {})
    overlap = sorted((set(render) & set(look)) | (set(camera) & set(look.get("camera", {}))))
    if overlap:
        raise SystemExit(f"{Path(render_path).name} repeats settings from {LOOK_FILE.name}: "
                         f"{', '.join(overlap)}")
    sets = render.get("animation_sets", {})
    render["animation_sets"] = {name: extend_set(sets, name) for name in sets}
    bodies = tomllib.loads(BODIES_FILE.read_text())["bodies"]
    return {**render, **look, "camera": {**look.get("camera", {}), **camera},
            **characters, "bodies": bodies}


def extend_set(sets, name):
    """An animation set, with those of the set it `extends`.

    `without` drops some of the base's animations, and with them the events that lead there;
    `take` adds animations of other sets ({set = [names]}). Its own animations come last: one the
    base has changes only what it gives, its `on` events being added to those there.
    """
    entry = sets[name]
    if "extends" not in entry:
        return entry
    for other in (entry["extends"], *entry.get("take", {})):
        if other not in sets:
            raise SystemExit(f"animation set {name}: unknown set {other!r}")
    base = extend_set(sets, entry["extends"])
    animations = {k: dict(v) for k, v in base["animations"].items() if k not in entry.get("without", [])}
    for other, names in entry.get("take", {}).items():
        animations.update({k: dict(sets[other]["animations"][k]) for k in names})
    for k, v in entry.get("animations", {}).items():
        old = animations.get(k, {})
        animations[k] = {**old, **v, **({"on": {**old.get("on", {}), **v["on"]}} if "on" in v else {})}
    for animation in animations.values():
        if "on" in animation:
            animation["on"] = {event: to for event, to in animation["on"].items() if to in animations}
    return {"initial": entry.get("initial", base["initial"]), "animations": animations}


def part_key(part):
    return part.get("type"), part.get("side", "both")


def merge_design(base, child):
    """Apply a child design on top of the design it extends.

    Plain fields replace the base's. Materials merge, with the child's colours winning, and so
    do variants (a child variant replaces the base's of the same name). A child part replaces
    the base part of the same type and side; other child parts are added. remove_parts lists
    base part types to drop. Gear layers merge by name the same way (remove_layers drops some).
    """
    merged = {k: v for k, v in base.items() if k not in ("parts", "materials", "variants", "draft")}
    merged.update({k: v for k, v in child.items()
                   if k not in ("parts", "materials", "variants", "layers", "extends",
                                "remove_parts", "remove_layers")})
    merged["materials"] = {**base.get("materials", {}), **child.get("materials", {})}
    merged["variants"] = {**base.get("variants", {}), **child.get("variants", {})}
    removed = set(child.get("remove_parts", []))
    replaced = {part_key(p) for p in child.get("parts", [])}
    merged["parts"] = [p for p in base.get("parts", [])
                       if p.get("type") not in removed and part_key(p) not in replaced]
    merged["parts"] += child.get("parts", [])
    layers = {layer["name"]: layer for layer in base.get("layers", []) + child.get("layers", [])}
    for name in child.get("remove_layers", []):
        layers.pop(name, None)
    if layers:
        merged["layers"] = list(layers.values())
    return merged


def read_design(name, seen=()):
    """Load data/designs/<name>.toml, applying the design it extends, if any."""
    path = DESIGNS / f"{name}.toml"
    if not path.exists():
        return None
    design = tomllib.loads(path.read_text())
    if "gear_of" in design:
        design = with_gear(design, name, (*seen, name))
    parent = design.get("extends")
    if parent is None:
        return design
    if parent in seen or parent == name:
        raise SystemExit(f"design {name}: extends loop through {parent!r}")
    base = read_design(parent, (*seen, name))
    if base is None:
        raise SystemExit(f"design {name}: extends unknown design {parent!r}")
    return merge_design(base, design)


def with_gear(design, name, seen):
    """Gives a design gear layers of another's: gear_of = { design = "chr_001", layers = [...] }. The
    materials they are made of come along, unless this design or the one it extends has its own."""
    wish = design.pop("gear_of")
    other = read_design(wish["design"], seen)
    layers = {layer["name"]: layer for layer in (other or {}).get("layers", [])}
    missing = [x for x in wish["layers"] if x not in layers]
    if missing:
        raise SystemExit(f"design {name}: {wish['design']!r} has no layers {', '.join(missing)}")
    taken = [layers[x] for x in wish["layers"]]
    parent = read_design(design["extends"], seen) if "extends" in design else {}
    own = {**(parent or {}).get("materials", {}), **design.get("materials", {})}
    of_them = {v for layer in taken for p in layer["parts"] for v in p.values() if isinstance(v, str)}
    brought = {m: c for m, c in other["materials"].items() if m in of_them and m not in own}
    design["materials"] = {**brought, **design.get("materials", {})}
    design["layers"] = taken + design.get("layers", [])
    return design


def expand_ramp(color):
    """Turn one base color into four toon bands, cooling the shadows slightly."""
    value = color.lstrip("#")
    r, g, b = (int(value[i:i + 2], 16) / 255 for i in (0, 2, 4))
    hue, light, saturation = colorsys.rgb_to_hls(r, g, b)
    bands = []
    toward_blue = (0.66 - hue + 0.5) % 1.0 - 0.5  # the short way round the colour wheel
    for step, offset in enumerate((-0.2, -0.1, 0.0, 0.11)):
        shifted = (hue + toward_blue * 0.035 * max(0, 2 - step)) % 1.0
        rgb = colorsys.hls_to_rgb(shifted, max(0.04, min(0.96, light + offset)),
                                  min(1.0, saturation * (1.06 if step < 2 else 1.0)))
        bands.append("#%02x%02x%02x" % tuple(round(c * 255) for c in rgb))
    return bands


def sheet_colours(design):
    """The colours a sheet's JSON lists for recolouring in the game: every material's four
    bands, and for each variant the four bands that replace a material's. Every pixel of a
    sheet is the outline colour or one band of one material, so swapping bands is exact."""
    ramps = design_ramps(design)
    variants = {name: {material: (list(color) if isinstance(color, list) else expand_ramp(color))
                       for material, color in changes.items()}
                for name, changes in design.get("variants", {}).items()}
    return {"materials": ramps, "variants": variants}


def design_ramps(design):
    """Four toon bands per material: given outright as a list, or made from one base colour."""
    ramps = {name: list(color) if isinstance(color, list) else expand_ramp(color)
             for name, color in design["materials"].items()}
    ramps.setdefault("ink", DEFAULT_INK)
    return ramps


def validate_design(cid, design, bodies):
    where = f"design {cid}"
    if design is None:
        return [f"{where}: data/designs/{cid}.toml is missing"]
    errors = []
    if design.get("body") not in bodies:
        errors.append(f"{where}: unknown body {design.get('body')!r}")
    materials = design.get("materials", {})
    if "skin" not in materials:
        errors.append(f"{where}: materials needs skin")
    for name, color in materials.items():
        bands = color if isinstance(color, list) else None
        if bands is not None and (len(bands) != 4 or not all(HEX_PATTERN.match(str(c)) for c in bands)):
            errors.append(f"{where}: material {name} must be #rrggbb or a list of four, dark to light")
        elif bands is None and not HEX_PATTERN.match(str(color)):
            errors.append(f"{where}: material {name} must be #rrggbb or a list of four, dark to light")
    known = set(materials) | {"ink"}
    ramps = design_ramps(design) if not errors else {}
    for variant, changes in design.get("variants", {}).items():
        if not isinstance(changes, dict) or not changes:
            errors.append(f"{where}: variant {variant!r} must be a table of material = colour")
            continue
        for material, color in changes.items():
            bands = color if isinstance(color, list) else [color]
            if material not in materials:
                errors.append(f"{where}: variant {variant!r} recolours unknown material {material!r}")
            elif not all(HEX_PATTERN.match(str(c)) for c in bands) or len(bands) not in (1, 4):
                errors.append(f"{where}: variant {variant!r} {material} must be #rrggbb or four bands")
            elif ramps:
                # The game swaps colours, so a recoloured material's bands must be its own.
                shared = [other for other, other_bands in ramps.items()
                          if other != material and set(other_bands) & set(ramps[material])]
                if shared:
                    errors.append(f"{where}: variant {variant!r} recolours {material}, whose colours "
                                  f"{', '.join(shared)} also uses; give them distinct colours")
    for field in ("foot_material", "toe_material"):
        if field in design and design[field] not in known:
            errors.append(f"{where}: unknown {field} {design[field]!r}")
    form = bodies.get(design.get("body"), {}).get("form", "biped")
    if form not in forms():
        return errors + [f"{where}: body form {form!r} has no scripts/kit/{form}/ folder"]
    allowed = forms()[form]["parts"]
    held = [p.get("type") for p in design.get("parts", [])
            if allowed.get(p.get("type"), {}).get("held")]
    if len(held) > 1:
        errors.append(f"{where}: holds more than one weapon ({', '.join(held)})")
    errors += check_parts(where, design.get("parts", []), allowed, form, known)
    # Layers: gear rendered as sheets of their own, drawn over the base sheet in the game.
    layers = design.get("layers", [])
    if layers and form != "biped":
        errors.append(f"{where}: layers are only for biped bodies")
    seen = set()
    for index, layer in enumerate(layers, 1):
        name = layer.get("name") if isinstance(layer, dict) else None
        if not isinstance(name, str) or not LAYER_PATTERN.match(name):
            errors.append(f"{where}: layer #{index} needs a name like kettle_hat")
            continue
        if name in seen:
            errors.append(f"{where}: two layers are named {name!r}")
        seen.add(name)
        parts = layer.get("parts", [])
        if not parts:
            errors.append(f"{where}: layer {name!r} has no parts")
        if any(allowed.get(p.get("type"), {}).get("held") for p in parts):
            errors.append(f"{where}: layer {name!r} holds a weapon; held weapons belong to the base")
        errors += check_parts(f"{where} layer {name!r}", parts, allowed, form, known)
    return errors


def check_parts(where, parts, allowed, form, known):
    errors = []
    for index, part in enumerate(parts, 1):
        info = allowed.get(part.get("type"))
        if info is None:
            errors.append(f"{where}: part #{index} type {part.get('type')!r} is not a {form} part")
            continue
        for field in ("material", *info["materials"]):
            if field in part and part[field] not in known:
                errors.append(f"{where}: part #{index} {field} uses unknown material {part[field]!r}")
    return errors


def is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def validate_animation_set(name, entry):
    """Check one animation collection and its state machine."""
    where = f"animation set {name}"
    animations = entry.get("animations", {})
    if not animations:
        return [f"{where}: needs at least one animation"]
    errors = []
    initial = entry.get("initial")
    if initial not in animations:
        errors.append(f"{where}: initial state {initial!r} is not an animation")
    if "idle" not in animations or next(iter(animations)) != "idle":
        errors.append(f"{where}: 'idle' must be the first animation")
    for state, animation in animations.items():
        label = f"{where}.{state}"
        errors += look_errors(label, animation)
        if not isinstance(animation.get("action"), str):
            errors.append(f"{label}: needs a library action")
        least = 1 if animation.get("mode") == "lie" else 2  # lying still: one frame will do
        if not is_int(animation.get("frames")) or animation.get("frames", 0) < least:
            errors.append(f"{label}: frames must be a whole number of {least} or more")
        if not isinstance(animation.get("stance"), str):
            errors.append(f"{label}: needs a stance")
        mode = animation.get("mode", "locomotion")
        if mode not in ANIMATION_MODES:
            errors.append(f"{label}: mode must be one of {sorted(ANIMATION_MODES)}")
        motions = set().union(*(f["motions"] for f in forms().values()))
        if mode == "procedural" and animation.get("action") not in motions:
            errors.append(f"{label}: procedural action must be one of {sorted(motions)}")
        if mode == "armed" and not isinstance(animation.get("pose"), str):
            errors.append(f"{label}: armed animations need a pose action")
        if animation.get("weapon", "held") not in ("held", "sheathed"):
            errors.append(f"{label}: weapon must be \"held\" or \"sheathed\"")
        if "travel" in animation and (not is_number(animation["travel"])
                                      or not 0 < animation["travel"] <= 1):
            errors.append(f"{label}: travel must be above 0 and at most 1")
        if mode == "strike":
            errors += strike_errors(label, animation)
        if mode in ("draw", "sheathe") and not is_number(animation.get("duration")):
            errors.append(f"{label}: {mode} animations need a duration")
        following, events = animation.get("next"), animation.get("on", {})
        if animation.get("loop", True):
            if following is not None:
                errors.append(f"{label}: a looping animation cannot have 'next'")
            if not events:
                errors.append(f"{label}: a looping animation needs an 'on' table")
        else:
            if animation.get("terminal"):
                if following is not None:
                    errors.append(f"{label}: a terminal animation cannot have 'next'")
            elif following not in animations:
                errors.append(f"{label}: a one-shot animation needs 'next' or terminal = true")
            if events:
                errors.append(f"{label}: a one-shot animation cannot accept events")
        for event, target in events.items():
            if target not in animations:
                errors.append(f"{label}: event {event} goes to unknown state {target!r}")
    if initial in animations:
        seen, stack = set(), [initial]
        while stack:
            state = stack.pop()
            if state in seen or state not in animations:
                continue
            seen.add(state)
            stack += list(animations[state].get("on", {}).values())
            if animations[state].get("next"):
                stack.append(animations[state]["next"])
        for state in animations:
            if state not in seen:
                errors.append(f"{where}.{state}: cannot be reached from {initial}")
    return errors


def strike_errors(label, animation):
    """Keys for a strike: [phase, [x, y, z], [x, y, z]] for the weapon hand and
    [phase, [x, y, z]] for the off hand, phases rising from 0 to 1."""
    errors = []
    vector = lambda v: isinstance(v, list) and len(v) == 3 and all(is_number(x) for x in v)  # noqa: E731
    for field, size in (("keys", 3), ("off_keys", 2)):
        keys = animation.get(field, [])
        phases = [k[0] for k in keys if isinstance(k, list) and k and is_number(k[0])]
        if (not isinstance(keys, list) or len(phases) != len(keys)
                or any(len(k) != size or not all(vector(v) for v in k[1:]) for k in keys)):
            errors.append(f"{label}: {field} must be a list of [phase, " + ", ".join(["[x, y, z]"] * (size - 1)) + "]")
        elif phases != sorted(phases) or any(not 0 <= p <= 1 for p in phases):
            errors.append(f"{label}: {field} phases must rise from 0 to 1")
    if "two_hands" in animation and not is_number(animation["two_hands"]):
        errors.append(f"{label}: two_hands must be a distance in metres")
    if not (animation.get("keys") or animation.get("off_keys") or "two_hands" in animation):
        errors.append(f"{label}: a strike needs keys, off_keys, or two_hands")
    return errors


def look_errors(label, animation):
    """looks (a many-headed body's heads, each turning on its own), holds (the share of a clip a
    `rock` part is in the hands) and stride (a shorter step for a locomotion clip)."""
    errors = []
    looks, holds = animation.get("looks", []), animation.get("holds")
    turn = lambda v: isinstance(v, list) and len(v) == 3 and all(is_number(x) for x in v)  # noqa: E731
    if (not isinstance(looks, list) or any(not isinstance(k, list) or len(k) < 3 or not is_number(k[0])
                                           or not all(turn(v) for v in k[1:]) for k in looks)):
        errors.append(f"{label}: looks must be a list of [phase, [yaw, pitch, roll], ... one per head]")
    elif looks and ([k[0] for k in looks] != sorted(k[0] for k in looks) or len({len(k) for k in looks}) > 1):
        errors.append(f"{label}: looks phases must rise, with the same number of heads in each")
    if "stride" in animation and not (is_number(animation["stride"]) and 0 < animation["stride"] <= 1):
        errors.append(f"{label}: stride must be a share, over 0 and up to 1")
    if holds is not None and not (isinstance(holds, list) and len(holds) == 2 and all(is_number(x) for x in holds)):
        errors.append(f"{label}: holds must be [from, to], shares of the clip")
    return errors


def errors_for(errors, cid):
    """The problems that concern one character, so others can keep working."""
    return [e for e in errors if e.startswith((f"character {cid}:", f"design {cid}:"))
            or not e.startswith(("character ", "design "))]


def validate(data):
    """Return a list of readable problems; an empty list means the data is valid."""
    errors = [f"render.toml: missing [{section}]" for section in RENDER_SECTIONS
              if section not in data]

    for name, entry in data.get("animation_sets", {}).items():
        errors += validate_animation_set(name, entry)

    characters = data.get("characters", {})
    if not characters:
        errors.append("no characters defined")
    names, sheets = {}, {}
    for cid, entry in characters.items():
        where = f"character {cid}"
        if not ID_PATTERN.match(cid):
            errors.append(f"{where}: id must look like chr_001")
        name = entry.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{where}: name is required")
        if name in names:
            errors.append(f"{where}: name also used by {names[name]}")
        names[name] = cid

        for field in ("model", "palette"):
            if field in entry:
                errors.append(f"{where}: {field} is no longer used; every character is built "
                              "from data/designs/<id>.toml")
        animation_set = entry.get("animation_set")
        errors += validate_design(cid, read_design(cid), data.get("bodies", {}))
        used = data.get("animation_sets", {}).get(animation_set, {})
        design = read_design(cid) or {}
        form = data.get("bodies", {}).get(design.get("body"), {}).get("form", "biped")
        offered = forms().get(form, {}).get("parts", {})
        sheathed = any(offered.get(p.get("type"), {}).get("sheathes") for p in design.get("parts", []))
        if not sheathed and any(a.get("mode") in ("draw", "sheathe")
                                for a in used.get("animations", {}).values()):
            errors.append(f"{where}: draw and sheathe animations need a weapon worn in a "
                          "scabbard, such as a belt_sword part")
        animations = used.get("animations", {}).values()
        procedural = [a.get("mode") == "procedural" for a in animations]
        if form != "biped" and not all(procedural):
            errors.append(f"{where}: a {form} body needs an animation set where every "
                          "animation is mode = \"procedural\"")
        if form == "biped" and any(procedural):
            errors.append(f"{where}: procedural animations are only for non-biped bodies")
        wrong = sorted({a.get("action") for a in animations if a.get("mode") == "procedural"}
                       - forms().get(form, {}).get("motions", set()))
        if form != "biped" and wrong:
            errors.append(f"{where}: {form} bodies cannot use motions {wrong}; "
                          f"use {sorted(forms()[form]['motions'])}")

        sheet = str(entry.get("sprite_sheet", ""))
        if not re.fullmatch(rf"{re.escape(cid)}_[a-z0-9_]+\.png", sheet):
            errors.append(f"{where}: sprite_sheet must look like {cid}_name.png")
        if sheet in sheets:
            errors.append(f"{where}: sprite_sheet also used by {sheets[sheet]}")
        sheets[sheet] = cid
        if animation_set not in data.get("animation_sets", {}):
            errors.append(f"{where}: unknown animation_set {animation_set!r}")
    return errors


def expand_animation_set(entry):
    """Split a collection into render clips and the state machine the game uses."""
    clips, states = [], {}
    for name, animation in entry["animations"].items():
        clips.append({"name": name, **{k: v for k, v in animation.items()
                                       if k not in ("stance", "next", "on", "terminal")}})
        states[name] = {"stance": animation["stance"], "loop": animation.get("loop", True),
                        "next": animation.get("next"), "on": animation.get("on", {}),
                        "terminal": animation.get("terminal", False)}
    return clips, {"initial": entry["initial"], "states": states}


def resolve(data, cid):
    """Merge shared settings and one character into a complete render config."""
    if cid not in data.get("characters", {}):
        raise SystemExit(f"unknown character {cid!r}")
    entry, sprite = data["characters"][cid], data["sprite"]
    size = sprite["size"]
    clips, machine = expand_animation_set(data["animation_sets"][entry["animation_set"]])
    config = {
        "character_id": cid,
        "library": data["animation"]["library"],
        "sprite": {
            "name": entry["sprite_sheet"].removesuffix(".png"),
            "size": size,
            "render_size": sprite["render_size"],
            "directions": sprite["directions"],
        },
        "camera": data["camera"],
        "light": data["light"],
        "outline": data["outline"],
        "texture": data["texture"],
        "follow": data["follow"],
        "clips": clips,
        "state_machine": machine,
    }
    design = read_design(cid)
    body = data["bodies"][design["body"]]
    ramps = design_ramps(design)
    if design.get("layers") or body.get("waterline"):
        ramps[MASK] = MASK_RAMP
    config.update(design=design, body=body, ramps=ramps)
    if "camera_target_z" in body:
        config["camera"] = {**data["camera"], "target_z": body["camera_target_z"]}
    if "frame_size" in body:  # a bigger frame at the same pixel scale, for large animals
        grow = body["frame_size"] / size
        config["sprite"] = {**config["sprite"], "size": body["frame_size"],
                            "render_size": round(sprite["render_size"] * grow)}
        config["camera"] = {**config["camera"], "ortho_scale": data["camera"]["ortho_scale"] * grow,
                            "depth_scale": grow}
    return config


def load_render_config(path):
    """Load the resolved render_config.json written by build_character.py."""
    return json.loads(Path(path).read_text())


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("command", choices=["validate", "list", "show", "animations"])
    ap.add_argument("id", nargs="?")
    args = ap.parse_args()
    data = load()
    errors = validate(data)
    if errors:
        print("\n".join(f"ERROR {e}" for e in errors))
        sys.exit(1)
    if args.command == "validate":
        print(f"OK: {len(data['characters'])} character(s) valid")
    elif args.command == "list":
        for cid, entry in sorted(data["characters"].items()):
            body = (read_design(cid) or {}).get("body", "?")
            print(f"{cid}  {entry['name']}  [{body}]  {entry['sprite_sheet']}")
    else:
        if args.id not in data["characters"]:
            raise SystemExit(f"unknown character {args.id!r}")
        if args.command == "show":
            print(json.dumps(data["characters"][args.id], indent=2))
            return
        set_name = data["characters"][args.id]["animation_set"]
        entry = data["animation_sets"][set_name]
        print(f"{args.id} uses {set_name}, starting in {entry['initial']}")
        for state, animation in entry["animations"].items():
            if animation.get("loop", True):
                moves = ", ".join(f"{k} -> {v}" for k, v in animation["on"].items())
            elif animation.get("terminal"):
                moves = "plays once and stays"
            else:
                moves = f"plays once -> {animation['next']}"
            print(f"  {state:<11} {animation['stance']:<10} {moves}")


if __name__ == "__main__":
    main()
