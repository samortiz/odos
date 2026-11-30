#!/usr/bin/env python
"""Advance every landscape asset in data/landscape.toml as far as it can go.

  .venv/bin/python scripts/landscape_pipeline.py status
  .venv/bin/python scripts/landscape_pipeline.py run --dry-run
  .venv/bin/python scripts/landscape_pipeline.py run [--only prp_004 ...]
  .venv/bin/python scripts/landscape_pipeline.py run --rebuild     # rebuild every asset
  .venv/bin/python scripts/landscape_pipeline.py validate

The state field in landscape.toml controls the work. See the comments in that file.
Every build repacks the atlases in output/landscape/final/.
"""
import argparse
import fcntl
import os
import subprocess
import sys
from pathlib import Path

import tomlkit

from landscape_data import LANDSCAPE_FILE, ROOT, STATES, errors_for, load, read_design, validate

NEXT_STEP = {
    "design": "write data/landscape/designs/<id>.toml; run then builds it",
    "build": "run: render the variants and repack the atlases",
    "done": "finished; set state = design or build to change it",
}
BUILD = Path(__file__).with_name("build_landscape.py")


def update(aid, **fields):
    """Re-read the file and change only these fields, so your edits and comments survive."""
    document = tomlkit.parse(LANDSCAPE_FILE.read_text())
    for key, value in fields.items():
        document["landscape"][aid][key] = value
    temporary = LANDSCAPE_FILE.with_name(f".{LANDSCAPE_FILE.name}.tmp")
    temporary.write_text(tomlkit.dumps(document))
    os.replace(temporary, LANDSCAPE_FILE)


def design_problem(data, aid):
    """Why this asset cannot be built yet, or None when it is ready."""
    design = read_design(aid)
    if design is None:
        return f"write data/landscape/designs/{aid}.toml"
    if design.get("draft"):
        return f"data/landscape/designs/{aid}.toml is marked draft; remove the draft line when ready"
    errors = errors_for(validate(data), aid)
    return f"ERROR {errors[0]}" if errors else None


def advance(aid):
    """Run the automatic steps for one asset until it needs someone."""
    while True:
        data = load()
        state = data["landscape"][aid]["state"]
        if state == "design":
            problem = design_problem(data, aid)
            if problem:
                update(aid, last_result=problem)
                return
            update(aid, state="build", last_result="Design ready")
        elif state == "build":
            built = subprocess.run([sys.executable, "-W", "ignore", str(BUILD), aid],
                                   cwd=ROOT, check=False)
            if built.returncode:
                update(aid, last_result="ERROR build failed; see the run output")
                return
            update(aid, state="done", last_result=f"Built assets/{aid}/; review/{aid}.png")
            return
        else:
            return


def selected(data, only):
    unknown = [aid for aid in only or [] if aid not in data["landscape"]]
    if unknown:
        raise SystemExit(f"unknown asset(s): {', '.join(unknown)}")
    return list(only) if only else sorted(data["landscape"])


def cmd_status(args):
    data = load()
    for aid in selected(data, args.only):
        entry = data["landscape"][aid]
        print(f"{aid}  {entry['name']:<14} {entry['state']:<7} {entry.get('last_result', '')}")
        print(f"         next: {NEXT_STEP.get(entry['state'], '?')}")


def cmd_validate(_args):
    data = load()
    errors = validate(data)
    if errors:
        raise SystemExit("\n".join(f"ERROR {e}" for e in errors))
    print(f"OK: {len(data['landscape'])} landscape asset(s) in the pipeline")


def cmd_run(args):
    data = load()
    ids = selected(data, args.only)
    bad = [aid for aid in ids if data["landscape"][aid]["state"] not in STATES]
    if bad:
        raise SystemExit(f"unknown state for: {', '.join(bad)}")
    if args.rebuild:
        ids = [aid for aid in ids if data["landscape"][aid]["state"] == "done"] + \
              [aid for aid in ids if data["landscape"][aid]["state"] != "done"]
    if args.dry_run:
        for aid in ids:
            state = "build" if args.rebuild and data["landscape"][aid]["state"] == "done" \
                else data["landscape"][aid]["state"]
            print(f"{aid}: {NEXT_STEP[state]}")
        return
    lock = open(ROOT / "output" / ".landscape_pipeline.lock", "w")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit("another landscape pipeline run is in progress")
    for aid in ids:  # each build repacks the atlases
        if args.rebuild and load()["landscape"][aid]["state"] == "done":
            update(aid, state="build")
        advance(aid)
    cmd_status(args)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="command", required=True)
    status = sub.add_parser("status")
    status.add_argument("--only", nargs="*")
    run = sub.add_parser("run")
    run.add_argument("--only", nargs="*")
    run.add_argument("--dry-run", action="store_true")
    run.add_argument("--rebuild", action="store_true", help="also rebuild finished assets")
    sub.add_parser("validate")
    args = ap.parse_args()
    {"status": cmd_status, "validate": cmd_validate, "run": cmd_run}[args.command](args)


if __name__ == "__main__":
    main()
