#!/usr/bin/env python
"""Write a design's materials and colour variants into its built sheet's JSON, without
rebuilding the sheet (export_rigged.py writes them on every build):

    .venv/bin/python scripts/sheet_variants.py chr_016 chr_025 ...
    .venv/bin/python scripts/sheet_variants.py --all

The game recolours a sheet for a variant by swapping each listed material's four bands for
the variant's (see "Colour variants" in README.md).
"""
import argparse
import json

from character_data import ROOT, load, read_design, sheet_colours

FINAL_DIR = ROOT / "output" / "characters" / "final"


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--all", action="store_true")
    args = ap.parse_args()
    data = load()
    ids = sorted(data["characters"]) if args.all else args.ids
    for cid in ids:
        sheet = data["characters"][cid]["sprite_sheet"]
        path = FINAL_DIR / sheet.replace(".png", ".json")
        if not path.exists():
            print(f"SKIP {cid}: {path.name} is not built")
            continue
        meta = json.loads(path.read_text())
        meta.update(sheet_colours(read_design(cid)))
        path.write_text(json.dumps(meta, indent=2))
        print(f"COLOURS {path.stem}: {len(meta['variants'])} variant(s)")


if __name__ == "__main__":
    main()
