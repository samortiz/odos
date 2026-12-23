#!/usr/bin/env python
"""Build sprite sheets from the character collection.

  .venv/bin/python scripts/build_character.py chr_001
  .venv/bin/python scripts/build_character.py --all
  .venv/bin/python scripts/build_character.py chr_001 --clips walk,swing --directions s,e
  .venv/bin/python scripts/build_character.py chr_001 --add-layers pickaxe,hammer

The sheet PNG and JSON go to output/characters/final/, and the GIFs for checking the
build go to output/characters/review/<id>_<name>/ (the sheet's name, such as chr_014_skunk).
With --out DIR, everything goes to that one folder instead.

Finished frames are cached (frame_cache.py, output/characters/cache/), one file per clip of
the base or of one gear layer in one direction, so a build renders only what changed since
the last: one edited animation re-renders that clip, one edited layer that layer. --fresh
renders everything again. Render passes go to a temporary folder that is removed afterwards.
The data files are only read.

A preview (--clips, --directions, --layers, or any of them) builds only the review GIFs for
the chosen clips, directions and layers, into output/characters/preview/<sheet name>/ (or
--out), and leaves the sheets alone. --layers takes layer names, or "none" for the base
alone. Its frames go into the cache like any build's.

Blender work is split into (direction, clip) pieces across parallel Blender processes; set
SPRITE_JOBS to change how many. Reducing passes to frames and writing GIFs use every core.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from character_data import PIPELINE_FILE, ROOT, errors_for, load, resolve, validate
from export_rigged import make_pool, reduce_unit, write_layer, write_outputs, write_previews
from frame_cache import FrameCache, load_frames

BLENDER = Path(os.environ.get("BLENDER", Path.home() / "bin/blender-5.2.3-linux-x64/blender"))
SCRIPTS = ROOT / "scripts"


CHARACTERS = ROOT / "output" / "characters"
REVIEW = CHARACTERS / "review"   # GIFs for checking a build, one folder per character
FINAL = CHARACTERS / "final"     # sheets and JSON for the game
PREVIEW = CHARACTERS / "preview" # GIFs from preview builds


def job_count(pieces):
    wanted = os.environ.get("SPRITE_JOBS")
    if wanted:
        return max(1, min(pieces, int(wanted)))
    return max(1, min(pieces, (os.cpu_count() or 1) // 3))


def plan_jobs(missing, frame_counts):
    """Split the units to render into one plan per Blender process.

    Units are grouped into (direction, clip) pieces, weighted by their renders, and the
    pieces dealt out heaviest first to the least loaded process. Each process solves every
    clip once (tens of seconds), so a few large plans beat many small ones."""
    pieces = {}
    for unit, clip, direction in missing:
        pieces.setdefault((direction, clip), []).append(unit)
    jobs = job_count(len(pieces))
    plans = [{} for _ in range(jobs)]
    load = [0] * jobs
    for (direction, clip), units in sorted(pieces.items(),
                                           key=lambda p: -frame_counts[p[0][1]] * len(p[1])):
        least = load.index(min(load))
        plans[least].setdefault(direction, {})[clip] = units
        load[least] += frame_counts[clip] * len(units)
    return [p for p in plans if p], sum(load)


def render_passes(config_path, passes, plans):
    """Render the planned units, one Blender process per plan, all at once."""
    threads = max(1, (os.cpu_count() or 1) // len(plans))
    running = []
    for index, plan in enumerate(plans):
        plan_path = passes.parent / f"plan_{index}.json"
        plan_path.write_text(json.dumps(plan))
        command = [str(BLENDER), "-b", "--factory-startup", "--disable-autoexec",
                   "-P", str(SCRIPTS / "render_rigged.py"), "--", str(config_path), str(passes),
                   "--plan", str(plan_path), "--threads", str(threads)]
        running.append((plan, subprocess.Popen(command, cwd=ROOT, stdout=subprocess.DEVNULL,
                                               stderr=subprocess.PIPE, text=True)))
    failed = []
    for plan, process in running:
        _, errors = process.communicate()
        if process.returncode:
            failed.append(f"{','.join(plan)}: {errors.strip()[-2000:]}")
    if failed:
        raise SystemExit("Blender render failed\n" + "\n".join(failed))


def work_folder(out):
    """A scratch folder for passes and the resolved config, removed when the step ends."""
    out.mkdir(parents=True, exist_ok=True)
    return Path(tempfile.mkdtemp(prefix=".work_", dir=out))


def choose(kind, given, known):
    """The names given for a preview filter, checked against the known ones."""
    if given is None:
        return list(known)
    names = [n.strip() for n in given.split(",") if n.strip()]
    unknown = [n for n in names if n not in known]
    if unknown:
        raise SystemExit(f"unknown {kind}: {', '.join(unknown)} (known: {', '.join(known)})")
    return [n for n in known if n in names]


def add_layers(data, cid, pool_for, given):
    """Render only these gear layers, in every clip and direction, and add them beside the sheets
    already in final/ (their files, and their names in the base's JSON). The base and the other
    layers are left as they are, though the code or data they were made from has moved on since:
    for a new layer, when the poses have not changed."""
    started = time.time()
    config = resolve(data, cid)
    stem = config["sprite"]["name"]
    meta_path = FINAL / f"{stem}.json"
    meta = json.loads(meta_path.read_text())
    layers = choose("layers", given, [layer["name"] for layer in config["design"].get("layers", [])])
    frame_counts = {c["name"]: c["frames"] for c in config["clips"]}
    directions = config["sprite"]["directions"]
    for clip, count in frame_counts.items():
        shipped = meta["animations"].get(f"{clip}_{directions[0]}")
        if not shipped or len(shipped["frames"]) != count:
            raise SystemExit(f"{cid}: the clip {clip} is not in its sheet as it is now; build it whole")
    fps = {clip: meta["animations"][f"{clip}_{directions[0]}"]["fps"] for clip in frame_counts}
    cache = FrameCache(config, BLENDER)
    wanted = [(u, c, d) for c in frame_counts for d in directions for u in layers]
    missing = [w for w in wanted if cache.lookup(*w) is None]
    print(f"ADD LAYERS {cid}: {', '.join(layers)} ({len(wanted) - len(missing)} of {len(wanted)} "
          f"clip-direction units cached)", flush=True)
    if missing:
        plans, renders = plan_jobs(missing, frame_counts)
        print(f"RENDER {renders} frames in {len(plans)} Blender processes", flush=True)
        work = work_folder(CHARACTERS)
        try:
            config_path = work / "render_config.json"
            config_path.write_text(json.dumps(config, indent=2))
            passes = work / "passes"
            render_passes(config_path, passes, plans)
            cache.save_usage(json.loads((passes / "usage.json").read_text()))
            tasks = [(str(passes), u, c, d, frame_counts[c], str(cache.target(u, c, d)), None)
                     for u, c, d in missing]
            for _ in pool_for(config).imap_unordered(reduce_unit, tasks, chunksize=2):
                pass
        finally:
            shutil.rmtree(work, ignore_errors=True)
    frames = {}
    for unit, clip, direction in wanted:
        images, depth, _ = load_frames(cache.lookup(unit, clip, direction))
        frames[(unit, clip, direction)] = (images, depth)
    common = {k: meta[k] for k in ("frame_size", "anchor", "projection", "pixels_per_world_unit")}
    for name in layers:
        meta.setdefault("layers", {})[name] = write_layer(config, fps, frames, name, FINAL, common)
    meta_path.write_text(json.dumps(meta, indent=2))
    print(f"DONE {stem}: {len(layers)} layers added ({time.time() - started:.0f}s)", flush=True)


def build(data, cid, pool_for, out=None, preview=None, fresh=False):
    """Build a character: the sheet and JSON go to final/, the review GIFs to review/<sheet name>/.

    With out, everything goes to that one folder instead (handy for trying changes). preview
    is None or {"clips", "directions", "layers"} (comma-separated names or None for all):
    then only those GIFs are written, to preview/<sheet name>/ or out.
    """
    started = time.time()
    config = resolve(data, cid)
    stem = config["sprite"]["name"]
    frame_counts = {c["name"]: c["frames"] for c in config["clips"]}
    clips = list(frame_counts)
    directions = config["sprite"]["directions"]
    layers = [layer["name"] for layer in config["design"].get("layers", [])]
    if preview:
        clips = choose("clips", preview["clips"], clips)
        directions = choose("directions", preview["directions"], directions)
        layers = [] if preview["layers"] == "none" else choose("layers", preview["layers"], layers)
    units = ["base"] + layers

    cache = FrameCache(config, BLENDER)
    wanted = [(u, c, d) for c in clips for d in directions for u in units]
    missing = wanted if fresh else [w for w in wanted if cache.lookup(*w) is None]
    print(f"BUILD {cid}: {data['characters'][cid]['name']} "
          f"({len(wanted) - len(missing)} of {len(wanted)} clip-direction units cached)", flush=True)

    if missing:
        plans, renders = plan_jobs(missing, frame_counts)
        print(f"RENDER {renders} frames in {len(plans)} Blender processes", flush=True)
        work = work_folder(CHARACTERS)
        try:
            config_path = work / "render_config.json"
            config_path.write_text(json.dumps(config, indent=2))
            passes = work / "passes"
            render_passes(config_path, passes, plans)
            cache.save_usage(json.loads((passes / "usage.json").read_text()))
            info = json.loads((passes / "clips.json").read_text())
            rendered = time.time()
            tasks = [(str(passes), u, c, d, frame_counts[c], str(cache.target(u, c, d)),
                      info[c] if u == "base" else None) for u, c, d in missing]
            for _ in pool_for(config).imap_unordered(reduce_unit, tasks, chunksize=2):
                pass
            print(f"EXPORT reduced {sum(frame_counts[c] for _, c, _ in missing)} frames in "
                  f"{time.time() - rendered:.0f}s", flush=True)
        finally:
            shutil.rmtree(work, ignore_errors=True)

    frames, info = {}, {}
    for unit, clip, direction in wanted:
        images, depth, clip_info = load_frames(cache.lookup(unit, clip, direction))
        frames[(unit, clip, direction)] = (images, depth)
        if clip_info is not None:
            info[clip] = clip_info
    for name in clips:
        if info[name]["move_speed"] > 0:  # measured in Blender on the solved poses
            print(f"SLIP {name}: planted feet move {info[name]['foot_slip_px']:.2f}px per frame",
                  flush=True)

    if preview:
        folder = Path(out) if out else PREVIEW / stem
        written = write_previews(config, frames, info, folder, clips, directions, layers,
                                 pool_for(config))
        shown = folder.relative_to(ROOT) if folder.is_relative_to(ROOT) else folder
        print(f"DONE preview: {len(written)} GIFs in {shown} ({time.time() - started:.0f}s)",
              flush=True)
        return

    sheets = Path(out) if out else FINAL
    gifs = Path(out) if out else REVIEW / stem  # named like the sheet: chr_014_skunk
    gifs.mkdir(parents=True, exist_ok=True)
    for old in gifs.glob(f"{stem}*.gif"):  # drop GIFs from animations that no longer exist
        old.unlink()
    write_outputs(config, frames, info, sheets, gifs, pool_for(config))
    meta = (sheets / data["characters"][cid]["sprite_sheet"]).with_suffix(".json")
    moves = [sys.executable, "-W", "ignore", str(SCRIPTS / "preview_move.py"),
             "--sheet", str(meta), "--out", str(gifs)]
    if config.get("body", {}).get("form", "biped") != "biped":
        moves.append("--no-drift")
    subprocess.run(moves, cwd=ROOT, check=True)
    subprocess.run([sys.executable, "-W", "ignore", str(SCRIPTS / "demo_states.py"),
                    "--sheet", str(meta), "--out", str(gifs)], cwd=ROOT, check=True)
    sheet = meta.with_suffix(".png")
    shown = sheet.relative_to(ROOT) if sheet.is_relative_to(ROOT) else sheet
    print(f"DONE {shown} ({time.time() - started:.0f}s)", flush=True)


class Pools:
    """One worker pool per character config, made when first needed."""

    def __init__(self):
        self.pool, self.owner = None, None

    def __call__(self, config):
        if self.owner is not config:
            self.close()
            self.pool, self.owner = make_pool(config), config
        return self.pool

    def close(self):
        if self.pool:
            self.pool.close()
            self.pool.join()
            self.pool = None


def main():
    ap = argparse.ArgumentParser(description="Build character sprite sheets")
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--out", help="put everything in this folder instead (one character only)")
    ap.add_argument("--fresh", action="store_true", help="render everything; ignore cached frames")
    ap.add_argument("--clips", help="preview: only these clips, comma-separated")
    ap.add_argument("--directions", help="preview: only these directions, comma-separated")
    ap.add_argument("--layers", help='preview: only these gear layers, comma-separated, or "none"')
    ap.add_argument("--add-layers", help="render only these gear layers, comma-separated, and add them "
                    "beside the sheets already in final/, which stay as they are")
    ap.add_argument("--file", default=str(PIPELINE_FILE), help="the pipeline file to read")
    args = ap.parse_args()
    data = load(args.file)
    ids = sorted(data["characters"]) if args.all else args.ids
    if not ids:
        ap.error("give at least one character id, or --all")
    unknown = [cid for cid in ids if cid not in data["characters"]]
    if unknown:
        raise SystemExit(f"unknown character(s): {', '.join(unknown)}")
    errors = validate(data)
    errors = [e for cid in ids for e in errors_for(errors, cid)]
    if errors:
        raise SystemExit("\n".join(f"ERROR {e}" for e in dict.fromkeys(errors)))
    if not BLENDER.exists():
        raise SystemExit(f"Blender not found at {BLENDER}; set the BLENDER environment variable")
    preview = None
    if args.clips or args.directions or args.layers:
        preview = {"clips": args.clips, "directions": args.directions, "layers": args.layers}
    if (args.out or preview) and len(ids) != 1:
        raise SystemExit("--out and the preview options work with one character")
    if args.add_layers and (args.out or preview or args.fresh):
        raise SystemExit("--add-layers goes with no other option")
    pools = Pools()
    try:
        for cid in ids:
            if args.add_layers:
                add_layers(data, cid, pools, args.add_layers)
            else:
                build(data, cid, pools, args.out, preview, args.fresh)
    finally:
        pools.close()


if __name__ == "__main__":
    main()
