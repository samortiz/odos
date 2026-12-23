"""Render a kit character with retargeted Quaternius clips or its form's procedural motion.

Run by build_character.py with a resolved render_config.json and an output folder:

  blender -b -P render_rigged.py -- config.json out [--directions se,sw] [--threads N]

Each frame is rendered once. The compositor writes three passes from that render:
<out>/<dir>/<clip>_NN_{toon,depth,lit}.png. It also writes <out>/clips.json.
A design with layers (gear drawn over the base in the game) renders each frame again per
layer, into <out>/layers/<name>/<dir>/: the layer's parts alone, with the base model in the
mask material, so the base still hides and shadows the gear but its own pixels are dropped.
--directions renders only some directions, so build_character.py can run several Blender
processes at once. --plan names exactly what to render instead: a JSON file of
{direction: {clip: [unit, ...]}}, where a unit is "base" or a layer's name. Every clip is
still solved, so the poses match a full build; only the renders are skipped.
<out>/usage.json lists the materials each unit draws (for build_character.py's frame cache).
"""
import argparse
import json
import math
import os
import sys
from pathlib import Path

import addon_utils
import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from character_data import MASK, load_render_config  # noqa: E402
import foot_lock  # noqa: E402
from foot_lock import sample_clip  # noqa: E402
import kit  # noqa: E402
from kit.biped.body import sole_points, turn_heads  # noqa: E402
from render_guides import FACING, pass_writer, setup_scene  # noqa: E402
from render_toon import pass_material  # noqa: E402
from sword import Combat  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SOURCE_FPS = 24
HIP_HEIGHT = 0.82
DOWN = Vector((0, 0, -1))
# Parents come first. "aim" joints hang straight down in our model's rest pose.
JOINTS = [
    ("hips", None, "DEF-hips", False),
    ("waist", "hips", "DEF-spine.001", False),
    ("chest", "waist", "DEF-spine.003", False),
    ("head", "chest", "DEF-head", False),
]
for ours, theirs in (("l", "R"), ("r", "L")):  # our l side is at -X, as is the rig's .R
    JOINTS += [
        (f"shoulder_{ours}", "chest", f"DEF-upper_arm.{theirs}", True),
        (f"elbow_{ours}", f"shoulder_{ours}", f"DEF-forearm.{theirs}", True),
        (f"hip_{ours}", "hips", f"DEF-thigh.{theirs}", True),
        (f"knee_{ours}", f"hip_{ours}", f"DEF-shin.{theirs}", True),
        (f"ankle_{ours}", f"knee_{ours}", f"DEF-foot.{theirs}", False),
    ]
JOINTS.append(("grip", "elbow_l", "DEF-hand.R", False))  # the sword hand


class Retargeter:
    def __init__(self, armature, joints, hip_height=HIP_HEIGHT):
        self.armature, self.joints, self.hip_height = armature, joints, hip_height
        self.rest = {}
        self.aim = {}
        names = {j[2] for j in JOINTS}
        missing = names - set(armature.data.bones.keys())
        if missing:
            raise SystemExit(f"rig is missing bones: {sorted(missing)}")
        for name, _, bone_name, aimed in JOINTS:
            rest = armature.data.bones[bone_name].matrix_local.to_quaternion()
            self.rest[name] = rest
            direction = rest @ Vector((0, 1, 0))
            self.aim[name] = DOWN.rotation_difference(direction) if aimed else Quaternion()
        self.hip_rest = armature.data.bones["DEF-hips"].head_local.copy()
        self.scale = hip_height / self.hip_rest.z
        for name, *_ in JOINTS:
            joints[name].rotation_mode = "QUATERNION"

    def set_action(self, action):
        data = self.armature.animation_data or self.armature.animation_data_create()
        data.action = action
        if action.slots:
            data.action_slot = action.slots[0]

    def read(self, time):
        """Return per-joint local rotations and the hip offset at a source frame."""
        scene = bpy.context.scene
        whole = math.floor(time)
        scene.frame_set(whole, subframe=time - whole)
        bones = self.armature.pose.bones
        model, local = {}, {}
        for name, parent, bone_name, _ in JOINTS:
            delta = bones[bone_name].matrix.to_quaternion() @ self.rest[name].inverted()
            model[name] = delta @ self.aim[name]
            local[name] = model[parent].inverted() @ model[name] if parent else model[name]
        return local, (bones["DEF-hips"].head - self.hip_rest) * self.scale

    def apply(self, local, hip):
        for name, rotation in local.items():
            self.joints[name].rotation_quaternion = rotation
        self.joints["hips"].location = (hip.x, hip.y, self.hip_height + hip.z)
        bpy.context.view_layer.update()


def follow_angles(cfg, chest):
    follow = cfg["follow"]
    mean = sum(chest) / len(chest)
    pack, tail = [], []
    for i in range(len(chest)):
        bounce = chest[i - 1] - mean
        pack.append(math.radians(max(-follow["max_pack_deg"], min(
            follow["max_pack_deg"], follow["pack_gain"] * bounce))))
        tail.append(math.radians(max(-follow["max_tail_deg"], min(
            follow["max_tail_deg"], follow["tail_gain"] * bounce))))
    return pack, tail


def clips_source(cfg):
    """The library action behind the idle clip, which anchors the combat stance."""
    return next(c["action"] for c in cfg["clips"] if c["name"] == "idle")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("config")
    ap.add_argument("out")
    ap.add_argument("--directions", help="comma-separated subset of the sprite directions")
    ap.add_argument("--threads", type=int, default=0, help="Cycles threads; 0 uses all cores")
    ap.add_argument("--plan", help="JSON {direction: {clip: [units]}}: render only these")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    cfg = load_render_config(args.config)
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    directions = args.directions.split(",") if args.directions else cfg["sprite"]["directions"]
    every_unit = ["base"] + [layer["name"] for layer in cfg["design"].get("layers", [])]
    if args.plan:
        plan = json.loads(Path(args.plan).read_text())
    else:
        plan = {d: {c["name"]: every_unit for c in cfg["clips"]} for d in directions}
    scene, cam = setup_scene(cfg)
    if args.threads:
        scene.render.threads_mode = "FIXED"
        scene.render.threads = args.threads
    scene.cycles.samples = 1
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 0
    scene.cycles.pixel_filter_type = "BOX"
    scene.cycles.filter_width = 0.01
    scene.render.dither_intensity = 0
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0

    light = Vector(cfg["light"]["direction"]).normalized()
    sun = scene.objects["sun"]
    sun.data.energy = math.pi
    sun.data.angle = 0
    sun.rotation_euler = light.to_track_quat("Z", "Y").to_euler()

    hip_height = HIP_HEIGHT
    form = cfg["body"].get("form", "biped")
    procedural = form != "biped"
    if not procedural:  # beasts use procedural motion, not the humanoid library
        addon_utils.enable("io_scene_gltf2")
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(ROOT / cfg["library"]))
        imported = set(bpy.data.objects) - before
        for obj in imported:
            obj.hide_render = True
        armature = next(o for o in imported if o.type == "ARMATURE")
        bpy.ops.object.select_all(action="DESELECT")

    body = cfg["body"]
    if not procedural:
        hip_height = body["hip_height"]
        foot_lock.configure(body["thigh"], body["shin"], sole_points(body))
    joints, meshes, props = kit.build_character(cfg["design"], body, cfg["ramps"])
    texture = cfg["texture"]
    forward = (cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    span = 1.3 * cfg["camera"].get("depth_scale", 1.0)  # a bigger frame holds a deeper model
    depth = (cam.location.copy(), forward, 8.0 - span, 8.0 + span)
    materials = {k: pass_material(f"pass_{k}", v, cfg["light"]["bands"], light, depth,
                                  texture["strength"].get(k, 0.0), texture["scale"],
                                  tuple(texture.get("stretch", {}).get(k, (1.0, 1.0, 1.0))))
                 for k, v in cfg["ramps"].items()}
    for obj, key in meshes:
        obj.data.materials.clear()
        obj.data.materials.append(materials[key])
    writer = pass_writer(scene)
    layers = props.get("layers", {})
    in_layer = {obj.name for objs in layers.values() for obj in objs}
    base = [(obj, materials[key]) for obj, key in meshes if obj.name not in in_layer]

    # Weapons in layers show their held piece while the weapon is in the hand (the frame's
    # held flag, as for the base's sword) and their stowed piece otherwise.
    held_names = {obj.name for obj in props.get("layer_held", [])}
    stowed_names = {obj.name for obj in props.get("layer_stowed", [])}
    for obj in props.get("hidden", []):  # built for the animations, never drawn
        obj.hide_render = True
    # The materials each unit draws: a unit's frames change only when these colours do.
    hidden_names = {obj.name for obj in props.get("hidden", [])}
    usage = {"base": sorted({key for obj, key in meshes
                             if obj.name not in in_layer and obj.name not in hidden_names}),
             "layers": {name: sorted({key for obj, key in meshes if obj in objs})
                        for name, objs in layers.items()}}
    temporary = out / f".usage_{os.getpid()}.json"
    temporary.write_text(json.dumps(usage, indent=2))
    temporary.replace(out / "usage.json")

    def render_layers(folder_of, file_name, held, names):
        """Render the frame once per named layer: its parts over the base drawn as mask."""
        if not names:
            return
        for obj, _ in base:
            obj.data.materials[0] = materials[MASK]
        for name, objs in layers.items():
            if name not in names:
                continue
            for obj in objs:
                obj.hide_render = (obj.name in held_names and not held) or (obj.name in stowed_names and held)
            writer.directory = str(folder_of(name))
            writer.file_name = file_name
            bpy.ops.render.render()
            for obj in objs:
                obj.hide_render = True
        for obj, material in base:
            obj.data.materials[0] = material

    for objs in layers.values():  # the base renders without any gear
        for obj in objs:
            obj.hide_render = True

    if procedural:
        retarget = kit.animator(form, joints, cfg["body"])
    else:
        retarget = Retargeter(armature, joints, hip_height)
    clips, info = {}, {}
    combat, idle_base = None, None
    for clip in cfg["clips"]:
        mode = clip.get("mode", "locomotion")
        if mode == "procedural":
            data = retarget.clip(clip["action"], clip["frames"], clip.get("loop", True))
            action = None
        else:
            action = bpy.data.actions[clip["action"]]
        if mode in ("locomotion", "armed"):
            data = sample_clip(retarget, joints, action, clip["frames"], SOURCE_FPS, clip.get("span", (0.0, 1.0)),
                               clip.get("stride", 1.0))
            if clip["name"] == "idle":
                idle_base = data
        if mode not in ("locomotion", "procedural") and combat is None:
            combat = Combat(retarget, joints, props, bpy.data.actions[clips_source(cfg)],
                            idle_base, SOURCE_FPS, cam, cfg)
        if mode == "armed":
            data = combat.arm(data, bpy.data.actions[clip["pose"]])
        elif mode == "draw":
            data = combat.draw(action, clip["frames"], clip["duration"])
        elif mode == "sheathe":
            data = combat.sheathe(action, clip["frames"], clip["duration"])
        elif mode == "smash":
            data = combat.smash(action, clip["frames"])
        elif mode == "strike":
            data = combat.strike(action, clip["frames"], clip)
        elif mode == "ride":
            data = combat.ride(action, clip["frames"], clip)
        elif mode == "lie":
            data = combat.lie(action, clip["frames"], clip)
        elif mode == "combat":
            data = combat.clip(action, clip["frames"], clip.get("loop", True),
                               clip.get("travel", 1.0), clip.get("weapon", "held") == "held",
                               clip.get("fit", False))
        pixels = cfg["sprite"]["size"] / cfg["camera"]["ortho_scale"]
        clips[clip["name"]] = data
        info[clip["name"]] = {
            "source": clip["action"], "frames": clip["frames"],
            "fps": round(clip["frames"] / data["duration"], 2),
            "duration_s": round(data["duration"], 3),
            "move_speed": round(data["speed"], 3),
            "stance_share": round(data["stance"], 3),
            "foot_slip_px": round(data["slip"] * pixels, 3),
            "floor_error_px": round(data["floor_error"] * pixels, 3),
            "max_hip_drop_px": round(data["max_hip_drop"] * pixels, 2),
            "hand_reach_error_px": round(data.get("reach_error", 0.0) * pixels, 2),
        }
        print(f"CLIP {clip['name']} {info[clip['name']]}", flush=True)

    options = {clip["name"]: clip for clip in cfg["clips"]}
    for direction, wanted in plan.items():
        joints["root"].rotation_euler.z = math.radians(FACING[direction])
        folder = out / direction
        folder.mkdir(parents=True, exist_ok=True)
        for name in layers:
            (out / "layers" / name / direction).mkdir(parents=True, exist_ok=True)
        for name, data in clips.items():
            units = wanted.get(name, [])
            if not units:
                continue
            layer_names = [u for u in units if u != "base"]
            joints["root"].location = (0, 0, data["ground"])
            pack, tail = follow_angles(cfg, data["chest"])
            steps = max(1, len(data["poses"]) - (0 if options[name].get("loop", True) else 1))
            holds = options[name].get("holds")
            for frame, (local, hip) in enumerate(data["poses"]):
                retarget.apply(local, hip)
                if props.get("heads", 1) > 1:
                    turn_heads(joints, props["heads"], local["head"], options[name].get("looks"), frame / steps)
                if props.get("thrown"):  # a rock, in both hands for part of a throw
                    shown = bool(holds) and holds[0] <= frame / steps <= holds[1]
                    for obj in props["thrown"]:
                        obj.hide_render = not shown
                    hands = [joints[f"elbow_{k}"].matrix_world @ Vector((0, 0, -props["forearm"])) for k in "lr"]
                    joints["rock"].location = joints["root"].matrix_world.inverted() @ ((hands[0] + hands[1]) / 2)
                joints["pack"].rotation_euler.x = pack[frame]
                joints["tail"].rotation_euler.x = tail[frame]
                if "sway" in joints:
                    joints["sway"].rotation_euler.x = pack[frame]
                held, blade = data.get("sword", [(props.get("always_held", False), {})] * len(data["poses"]))[frame]
                for obj in props["held"]:
                    obj.hide_render = not held
                for obj in props["sheathed"]:
                    obj.hide_render = held
                props["blade"].scale.z = blade.get(direction, 1.0)
                bpy.context.view_layer.update()
                for piece in props.get("cloth", []):
                    piece.update()
                if "base" in units:
                    writer.directory = str(folder)
                    writer.file_name = f"{name}_{frame:02d}_"
                    bpy.ops.render.render()
                render_layers(lambda layer: out / "layers" / layer / direction,
                              f"{name}_{frame:02d}_", held, layer_names)
        print(f"RENDERED {direction}", flush=True)
    # Parallel processes compute the same clip data, so whichever finishes last is fine.
    temporary = out / f".clips_{os.getpid()}.json"
    temporary.write_text(json.dumps(info, indent=2))
    temporary.replace(out / "clips.json")
    print("RIGGED_DONE", flush=True)


if __name__ == "__main__":
    main()
