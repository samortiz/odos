"""The character kit: one folder per body form, holding its body, motions, and parts.

  kit/<form>/body.py      builds the bare body from a bodies.toml entry (build_character)
  kit/<form>/motions.py   procedural motion (Animator); bipeds use the motion library instead
  kit/<form>/*.py         parts, each a function tagged with @part("name")

A body in bodies.toml names its form with form = "<folder>"; bodies without one are "biped".
Adding a part is adding a tagged function to any file in its form's folder. Adding a form is
adding a folder. Validation discovers both by reading the files (see catalog.py), so there is
nothing else to register.

The build modules import bpy and run inside Blender; this file and catalog.py do not.
"""
import importlib
import pkgutil
from pathlib import Path

FOLDER = Path(__file__).parent
_PARTS = {}  # form -> part name -> function


def part(name, materials=(), held=False, sheathes=False):
    """Register a part function for the form whose folder holds it.

    materials: option names, besides "material", that take a material name.
    held: True for a weapon in the grip; a design holds at most one.
    sheathes: True when the weapon can be drawn and sheathed, which the draw and sheathe
    animations need.
    """
    def register(function):
        form = function.__module__.split(".")[1]
        _PARTS.setdefault(form, {})[name] = function
        return function
    return register


def form_of(body):
    return body.get("form", "biped")


def parts(form):
    """Import every module in the form's folder so its parts register, and return them."""
    for module in pkgutil.iter_modules([str(FOLDER / form)]):
        importlib.import_module(f"kit.{form}.{module.name}")
    return _PARTS.get(form, {})


def build_character(design, body, ramps):
    """Build a design's body and parts. Returns joints, meshes, and props for the renderer."""
    form = form_of(body)
    builder = importlib.import_module(f"kit.{form}.body")
    return builder.build_character(design, body, ramps, parts(form))


def animator(form, joints, body):
    """The procedural animator for a form, with the same apply() call as the retargeter."""
    return importlib.import_module(f"kit.{form}.motions").Animator(joints, body)
