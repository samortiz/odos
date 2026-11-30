#!/usr/bin/env python
"""Build landscape assets and pack their atlases.

  .venv/bin/python scripts/build_landscape.py prp_004
  .venv/bin/python scripts/build_landscape.py --all
  .venv/bin/python scripts/build_landscape.py --pack      # repack atlases only

Each asset's sprites go to output/landscape/assets/<id>/ and its contact sheet to
output/landscape/review/<id>.png. The atlases (every built asset) go to
output/landscape/final/. Render passes go to a temporary folder that is removed afterwards.
Variants render in parallel Blender processes; set SPRITE_JOBS to change how many.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from build_character import BLENDER
from export_landscape import (ASSETS, LANDSCAPE, export, export_swatch, pack, palette_ramps,
                              review, review_swatch)
from landscape_data import ROOT, errors_for, load, resolve, validate

SCRIPTS = ROOT / "scripts"


def job_count(count):
    wanted = os.environ.get("SPRITE_JOBS")
    if wanted:
        return max(1, min(count, int(wanted)))
    return max(1, min(count, (os.cpu_count() or 1) // 3))


def render(config_path, passes, variants):
    """Render the passes, splitting the variants across parallel Blender processes."""
    jobs = job_count(len(variants))
    groups = [variants[i::jobs] for i in range(jobs)]
    threads = max(1, (os.cpu_count() or 1) // jobs)
    running = []
    for group in groups:
        pairs = ",".join(f"{seed}:{yaw}:{state}" for seed, yaw, state in group)
        command = [str(BLENDER), "-b", "--factory-startup", "--disable-autoexec",
                   "-P", str(SCRIPTS / "render_landscape.py"), "--", str(config_path),
                   str(passes), "--variants", pairs, "--threads", str(threads)]
        running.append((pairs, subprocess.Popen(command, cwd=ROOT, stdout=subprocess.DEVNULL,
                                                stderr=subprocess.PIPE, text=True)))
    failed = []
    for pairs, process in running:
        _, errors = process.communicate()
        if process.returncode:
            failed.append(f"{pairs}: {errors.strip()[-2000:]}")
    if failed:
        raise SystemExit("Blender render failed\n" + "\n".join(failed))


def build(data, aid):
    cfg = resolve(data, aid)
    print(f"BUILD {aid}: {cfg['name']}", flush=True)
    LANDSCAPE.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix=".work_", dir=LANDSCAPE))
    try:
        config_path = work / "config.json"
        config_path.write_text(json.dumps(cfg, indent=2))
        variants = [(seed, yaw, state) for seed in cfg["seeds"] for yaw in cfg["yaws"]
                    for state in cfg["states"]]
        render(config_path, work / "passes", variants)
        if cfg["kind"] == "ground":
            info = export_swatch(cfg, work / "passes", ASSETS / aid)
            review_swatch(info, palette_ramps(data))
        else:
            info = export(cfg, work / "passes", ASSETS / aid)
            review(info, opacity=data["defaults"]["shadow_opacity"])
    finally:
        shutil.rmtree(work, ignore_errors=True)
    made = "1 swatch" if cfg["kind"] == "ground" else f"{len(info['variants'])} variants"
    print(f"DONE {aid}: {made}; review/{aid}.png", flush=True)


def main():
    ap = argparse.ArgumentParser(description="Build landscape assets")
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--pack", action="store_true", help="only repack the atlases")
    args = ap.parse_args()
    data = load()
    if not args.pack:
        ids = sorted(data["landscape"]) if args.all else args.ids
        if not ids:
            ap.error("give at least one asset id, or --all, or --pack")
        unknown = [aid for aid in ids if aid not in data["landscape"]]
        if unknown:
            raise SystemExit(f"unknown asset(s): {', '.join(unknown)}")
        errors = [e for aid in ids for e in errors_for(validate(data), aid)]
        if errors:
            raise SystemExit("\n".join(f"ERROR {e}" for e in dict.fromkeys(errors)))
        if not BLENDER.exists():
            raise SystemExit(f"Blender not found at {BLENDER}; set the BLENDER environment variable")
        for aid in ids:
            build(data, aid)
    pack(data)


if __name__ == "__main__":
    sys.exit(main())
