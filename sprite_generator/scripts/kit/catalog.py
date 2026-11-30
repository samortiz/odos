"""What the kit offers, read from its files without importing them (no Blender needed).

  forms()  ->  {form: {"parts": {name: {"materials": [...], "held": bool, "sheathes": bool}},
                       "motions": {name, ...}}}

A form is any folder in kit/ with a body.py. Parts are functions tagged @part("name", ...)
in any file of that folder. Motions are the motion_<name> methods in its motions.py.
"""
import ast
from functools import lru_cache
from pathlib import Path

FOLDER = Path(__file__).parent


def literal(node, default):
    try:
        return ast.literal_eval(node)
    except ValueError:
        return default


def read_parts(path):
    found = {}
    for node in ast.walk(ast.parse(path.read_text())):
        if not isinstance(node, ast.FunctionDef):
            continue
        for tag in node.decorator_list:
            if isinstance(tag, ast.Call) and getattr(tag.func, "id", None) == "part" and tag.args:
                options = {k.arg: literal(k.value, None) for k in tag.keywords}
                found[literal(tag.args[0], node.name)] = {
                    "materials": list(options.get("materials") or []),
                    "held": bool(options.get("held")),
                    "sheathes": bool(options.get("sheathes")),
                }
    return found


def read_motions(path):
    if not path.exists():
        return set()
    return {node.name.removeprefix("motion_") for node in ast.walk(ast.parse(path.read_text()))
            if isinstance(node, ast.FunctionDef) and node.name.startswith("motion_")}


@lru_cache(maxsize=1)
def forms():
    result = {}
    for folder in sorted(p for p in FOLDER.iterdir() if (p / "body.py").exists()):
        parts = {}
        for path in sorted(folder.glob("*.py")):
            parts.update(read_parts(path))
        result[folder.name] = {"parts": parts, "motions": read_motions(folder / "motions.py")}
    return result


if __name__ == "__main__":
    for form, entry in forms().items():
        print(f"{form}: {len(entry['parts'])} parts, motions: {', '.join(sorted(entry['motions'])) or '(motion library)'}")
        for name, info in sorted(entry["parts"].items()):
            extra = ", ".join(info["materials"])
            print(f"  {name:<16} {'held  ' if info['held'] else ''}{extra}")
