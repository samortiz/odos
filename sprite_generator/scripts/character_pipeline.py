#!/usr/bin/env python
"""Advance every character in data/pipeline.toml as far as it can go.

  .venv/bin/python scripts/character_pipeline.py status
  .venv/bin/python scripts/character_pipeline.py run --dry-run
  .venv/bin/python scripts/character_pipeline.py run [--only chr_002 ...]
  .venv/bin/python scripts/character_pipeline.py validate

The state field in pipeline.toml controls the work. See the comments in that file.
"""
import argparse
import fcntl
import os
import subprocess
import sys
from pathlib import Path

import tomlkit

from build_character import CHARACTERS
from character_data import ID_PATTERN, PIPELINE_FILE, ROOT, errors_for, load, read_design, validate


NEXT_STEP = {
    "design": "write data/designs/<id>.toml; run then builds it",
    "build": "run: build the sprite sheet into final/",
    "done": "finished; set state = design or build to change it",
}
STATES = tuple(NEXT_STEP)
RETIRED_FIELDS = ("body", "weapon", "chosen_concept", "concept_count")


def read_pipeline(path):
    return tomlkit.parse(Path(path).read_text()).unwrap()


def update(path, cid, **fields):
    """Re-read the file and change only these fields, so your edits and comments survive."""
    path = Path(path)
    document = tomlkit.parse(path.read_text())
    for key, value in fields.items():
        document["characters"][cid][key] = value
    temporary = path.with_name(f".{path.name}.tmp")
    temporary.write_text(tomlkit.dumps(document))
    os.replace(temporary, path)


def validate_pipeline(pipeline):
    errors = []
    characters = pipeline.get("characters", {})
    if not characters:
        errors.append("pipeline: no characters listed")
    names = {}
    for cid, entry in characters.items():
        where = f"pipeline {cid}"
        if not ID_PATTERN.match(cid):
            errors.append(f"{where}: id must look like chr_001")
        for field in ("name", "prompt"):
            if not isinstance(entry.get(field), str) or not entry.get(field, "").strip():
                errors.append(f"{where}: {field} is required")
        if entry.get("name") in names:
            errors.append(f"{where}: name also used by {names[entry['name']]}")
        names[entry.get("name")] = cid
        if entry.get("state") not in STATES:
            errors.append(f"{where}: state must be one of {', '.join(STATES)}")
        animations = entry.get("animations")
        if not isinstance(animations, list) or not animations \
                or not all(isinstance(a, str) and a.strip() for a in animations):
            errors.append(f"{where}: animations must be a list of names")
        for field in RETIRED_FIELDS:
            if field in entry:
                errors.append(f"{where}: {field} is no longer used; remove it "
                              "(the body and weapon now live in data/designs/<id>.toml)")
    return errors


def model_problem(data, cid):
    """Why this character cannot be rendered yet, or None when it is ready."""
    design = read_design(cid)
    if design is None:
        return f"write data/designs/{cid}.toml"
    if design.get("draft"):
        return f"data/designs/{cid}.toml is marked draft; remove the draft line when ready"
    errors = errors_for(validate(data), cid)
    return f"ERROR {errors[0]}" if errors else None


def advance(cid, path):
    """Run the automatic steps for one character until it needs someone."""
    while True:
        entry = read_pipeline(path)["characters"][cid]
        state = entry["state"]
        if state == "design":
            problem = model_problem(load(path), cid)
            if problem:
                update(path, cid, last_result=problem)
                return
            update(path, cid, state="build", last_result="Design ready")
        elif state == "build":
            built = subprocess.run([sys.executable, str(Path(__file__).with_name("build_character.py")),
                                    cid, "--file", str(path)], cwd=ROOT, check=False)
            if built.returncode:
                update(path, cid, last_result="ERROR build failed; see the run output")
                return
            sheet = load(path)["characters"][cid]["sprite_sheet"]
            update(path, cid, state="done",
                   last_result=f"Built final/{sheet}; GIFs in review/{sheet.removesuffix('.png')}/")
            return
        else:
            return


def require_valid(pipeline):
    errors = validate_pipeline(pipeline)
    if errors:
        raise SystemExit("\n".join(f"ERROR {e}" for e in errors))


def selected(pipeline, only):
    characters = pipeline["characters"]
    unknown = [cid for cid in only or [] if cid not in characters]
    if unknown:
        raise SystemExit(f"unknown character(s): {', '.join(unknown)}")
    return list(only) if only else sorted(characters)


def cmd_status(args):
    pipeline = read_pipeline(args.file)
    require_valid(pipeline)
    for cid in selected(pipeline, args.only):
        entry = pipeline["characters"][cid]
        print(f"{cid}  {entry['name']}  [{entry['state']}]")
        print(f"  Next: {NEXT_STEP[entry['state']]}")
        if entry.get("last_result"):
            print(f"  Last: {entry['last_result']}")


def cmd_run(args):
    pipeline = read_pipeline(args.file)
    require_valid(pipeline)
    ids = selected(pipeline, args.only)
    if args.dry_run:
        for cid in ids:
            print(f"{cid}  {pipeline['characters'][cid]['name']}: "
                  f"{NEXT_STEP[pipeline['characters'][cid]['state']]}")
        return
    CHARACTERS.mkdir(parents=True, exist_ok=True)
    with open(CHARACTERS / ".pipeline.lock", "w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("another pipeline run is already active") from None
        for cid in ids:
            try:
                advance(cid, args.file)
            except SystemExit as error:
                update(args.file, cid, last_result=f"ERROR {error}")
    cmd_status(args)


def main():
    ap = argparse.ArgumentParser(description="Character production pipeline")
    ap.add_argument("command", choices=["status", "run", "validate"])
    ap.add_argument("--only", nargs="+", metavar="ID")
    ap.add_argument("--dry-run", action="store_true", help="show what run would do")
    ap.add_argument("--file", default=str(PIPELINE_FILE))
    args = ap.parse_args()
    if args.command == "status":
        cmd_status(args)
    elif args.command == "run":
        cmd_run(args)
    else:
        pipeline = read_pipeline(args.file)
        require_valid(pipeline)
        print(f"OK: {len(pipeline['characters'])} character(s) in the pipeline")


if __name__ == "__main__":
    main()
