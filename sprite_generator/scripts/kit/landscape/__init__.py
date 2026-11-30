"""The landscape kit: generators that build props from a design's parameters.

  kit/landscape/model.py   Model: geometry gathered per material role, with shape helpers
  kit/landscape/*.py       generators, each a function tagged with @generator("name")

A generator takes a Model and the design's parameters (already picked for one seed) and adds
geometry to the model's material roles. Adding a generator is adding a tagged function to
any file in this folder; landscape_data.py finds the tags by reading the files.

The generator modules import bpy and run inside Blender; this file does not.
"""
import importlib
import pkgutil
import random
from pathlib import Path

FOLDER = Path(__file__).parent
_GENERATORS = {}


def generator(name):
    """Register a function as the generator a design names with generator = "<name>"."""
    def register(function):
        _GENERATORS[name] = function
        return function
    return register


def pick(params, rng):
    """One seed's parameters: [low, high] ranges become a value (whole numbers stay whole)."""
    picked = {}
    for name, value in params.items():
        if isinstance(value, list):
            low, high = value
            whole = isinstance(low, int) and isinstance(high, int)
            picked[name] = rng.randint(low, high) if whole else rng.uniform(low, high)
        else:
            picked[name] = value
    return picked


LAST_META = {}


def build(cfg, seed, root, lattice=None, state=""):
    """Build one seed of an asset under root. Returns [(object, [palette material per slot])].

    lattice: the (a, b) repeat vectors of a ground swatch; the generator builds one cell.
    state: a named state whose parameter overrides apply on top of the seed's picks, so every
    state of a seed is the same model with only those parameters changed.
    The generator may record facts for the game in model.meta (door points); they are left in
    LAST_META.
    """
    global LAST_META
    for module in pkgutil.iter_modules([str(FOLDER)]):
        importlib.import_module(f"kit.landscape.{module.name}")
    from kit.landscape.model import Model

    rng = random.Random(f"{cfg['id']}:{seed}")
    params = pick(cfg["params"], rng)
    params.update(cfg.get("options", {}))
    params.update(cfg.get("states", {}).get(state, {}))
    model = Model(rng)
    model.lattice = lattice
    # drop_<role> = 1 (most often in a picked state) builds the model as ever but leaves that
    # role's parts out: the flowers, seed heads or cattails gathered, all else where it was.
    model.drop = {k[5:] for k, v in params.items() if k.startswith("drop_") and v}
    _GENERATORS[cfg["generator"]](model, params)
    LAST_META = model.meta
    return [(obj, [material_for(cfg["roles"], role) for role in roles]) for obj, roles in model.finish(root)]


def material_for(roles, role):
    """The palette material for a role. An optional "<role>_alt" or "<role>_line" role (a
    share of a wall's stones, the lines under a roof's courses) falls back to the role's own
    material when a design leaves it out."""
    if role in roles:
        return roles[role]
    return roles[role.removesuffix("_alt").removesuffix("_line")]
