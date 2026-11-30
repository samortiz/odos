"""Render a landscape asset's variants with the shared look (run inside Blender).

  blender -b --factory-startup -P scripts/render_landscape.py -- <config.json> <out>
          [--variants 1:0,1:120,...] [--threads N]

For each seed and yaw it writes two renders into <out>:
  <variant>_obj_{toon,depth,lit}.png   the model, as for a character frame
  <variant>_shd_lit.png                 the model's cast shadow on a white ground plane,
                                        with the model itself hidden from the camera
and <out>/variants_<first>.json with each variant's frame size and anchor.

The frame is sized to fit the model and its shadow at the characters' pixel scale. Its edges
sit a whole number of pixels from the ground point, so the anchor is exact.

A ground swatch (kind "ground") is one render instead, s01_y000_obj_*.png, exactly
swatch_size pixels. The generator builds one lattice cell: the patch of ground whose image
repeats every swatch_size pixels on screen. Eight copies surround it, so whatever crosses
the cell's edge, or casts a shadow across it, continues seamlessly in the image.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit.landscape as landscape  # noqa: E402
from render_guides import new_material, pass_writer, setup_scene  # noqa: E402
from render_toon import pass_material  # noqa: E402

MARGIN = 2           # final pixels around the model, room for the outline
CAMERA_DISTANCE = 60.0
SHADOW_LIT = 0.5     # ground lit below this share of full sun counts as shadow


def variant_name(seed, yaw, state=""):
    return f"s{seed:02d}_y{int(round(yaw)):03d}" + (f"_{state}" if state else "")


def world_points(objects):
    points = []
    for obj in objects:
        matrix = obj.matrix_world
        points += [matrix @ v.co for v in obj.data.vertices]
    return points


def frame_for(points, light, right, up, ppu):
    """Pixel bounds of the model and its shadow, relative to the ground point."""
    reach = [p - light * (p.z / light.z) for p in points if p.z > 0]  # shadow on the ground
    xs = [p.dot(right) * ppu for p in points + reach]
    ys = [-p.dot(up) * ppu for p in points + reach]
    left, top = math.floor(min(xs)) - MARGIN, math.floor(min(ys)) - MARGIN
    right_px, bottom = math.ceil(max(xs)) + MARGIN, math.ceil(max(ys)) + MARGIN
    return left, top, right_px - left, bottom - top


def ground_plane():
    bpy.ops.mesh.primitive_plane_add(size=200)
    plane = bpy.context.object
    mat = new_material("ground")
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    bsdf.inputs["Color"].default_value = (1, 1, 1, 1)
    links.new(bsdf.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    plane.data.materials.append(mat)
    return plane


def lattice_for(width, height, right, up, ppu):
    """The ground vectors (z = 0) whose images move exactly (width, 0) and (0, height) pixels."""
    det = right.x * up.y - right.y * up.x

    def solve(dx, dy):  # dot with right = dx, dot with up = -dy (screen y points down)
        x, y = dx / ppu, -dy / ppu
        return Vector(((x * up.y - right.y * y) / det, (right.x * y - x * up.x) / det, 0.0))
    return solve(width, 0), solve(0, height)


def assign_materials(objects, cfg, light, depth):
    """One pass material per palette material, placed slot by slot."""
    made = {}
    for obj, slots in objects:
        for index, name in enumerate(slots):
            if name not in made:
                grain = cfg["grain"][name]
                made[name] = pass_material(
                    f"pass_{name}", cfg["ramps"][name], cfg["light"]["bands"], light,
                    depth, grain["strength"], grain["scale"], tuple(grain["stretch"]))
            # Replace slot by slot: clearing the list would reset every face's slot.
            if index < len(obj.data.materials):
                obj.data.materials[index] = made[name]
            else:
                obj.data.materials.append(made[name])
    return made


def render_swatch(cfg, scene, cam, writer, root, out, axes, light):
    """Render one ground swatch that tiles in screen space."""
    right, up, back = axes
    width, height = cfg["swatch_size"]
    ppu, ss = cfg["pixels_per_unit"], cfg["supersample"]
    a, b = lattice_for(width, height, right, up, ppu)
    objects = landscape.build(cfg, 1, root, lattice=(a, b))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if i or j:
                for obj, _ in objects:
                    twin = obj.copy()  # shares the mesh, so it shares the materials too
                    scene.collection.objects.link(twin)
                    twin.parent = root
                    twin.location = a * i + b * j
    centre = (a + b) / 2
    scene.render.resolution_x = width * ss
    scene.render.resolution_y = height * ss
    cam.data.ortho_scale = max(width, height) / ppu
    cam.location = centre + back * CAMERA_DISTANCE
    bpy.context.view_layer.update()
    forward = -back
    depth = (cam.location.copy(), forward, CAMERA_DISTANCE - 10, CAMERA_DISTANCE + 10)
    assign_materials(objects, cfg, light, depth)
    name = variant_name(1, 0)
    writer.directory = str(out)
    writer.file_name = f"{name}_obj_"
    bpy.ops.render.render()
    (out / f"variants_{name}.json").write_text(json.dumps([{
        "name": name, "seed": 1, "yaw": 0, "width": width, "height": height, "anchor": [0, 0],
        "depth_threshold": 255, "shadow_lit": 0, "lattice": [list(a), list(b)]}], indent=2))
    print(f"RENDERED swatch {width}x{height}", flush=True)


def clear_model(root):
    for obj in list(root.children):
        mesh = obj.data
        bpy.data.objects.remove(obj)
        bpy.data.meshes.remove(mesh)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("config")
    ap.add_argument("out")
    ap.add_argument("--variants", help="seed:yaw:state triples, comma-separated (default: all)")
    ap.add_argument("--threads", type=int, default=0)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    cfg = json.loads(Path(args.config).read_text())
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    if args.variants:
        variants = [(int(s), float(y), st) for s, y, st in
                    ((v.split(":") + [""])[:3] for v in args.variants.split(","))]
    else:
        variants = [(s, float(y), st) for s in cfg["seeds"] for y in cfg["yaws"]
                    for st in cfg.get("states", {"": {}})]

    scene, cam = setup_scene({"sprite": {"render_size": 64},
                              "camera": {**cfg["camera"], "ortho_scale": 1.0, "target_z": 0.0}})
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
    cam.data.clip_start = 0.1
    cam.data.clip_end = CAMERA_DISTANCE * 3

    light = Vector(cfg["light"]["direction"]).normalized()
    sun = scene.objects["sun"]
    sun.data.energy = math.pi
    sun.data.angle = 0
    sun.rotation_euler = light.to_track_quat("Z", "Y").to_euler()
    writer = pass_writer(scene)
    plane = ground_plane()

    bpy.context.view_layer.update()
    axes = cam.matrix_world.to_3x3()
    right, up, back = axes.col[0].normalized(), axes.col[1].normalized(), axes.col[2].normalized()
    forward = -back
    ppu, ss = cfg["pixels_per_unit"], cfg["supersample"]

    root = bpy.data.objects.new("root", None)
    scene.collection.objects.link(root)
    if cfg["kind"] == "ground":
        plane.hide_render = True
        render_swatch(cfg, scene, cam, writer, root, out, (right, up, back), light)
        print("LANDSCAPE_DONE", flush=True)
        return
    meta = []
    by_seed = {}
    for seed, yaw, state in variants:
        by_seed.setdefault((seed, state), []).append(yaw)
    for (seed, state), yaws in by_seed.items():
        clear_model(root)
        root.rotation_euler = (0, 0, 0)
        objects = landscape.build(cfg, seed, root, state=state)
        model_meta = landscape.LAST_META
        for yaw in yaws:
            root.rotation_euler.z = math.radians(yaw)
            bpy.context.view_layer.update()
            points = world_points([o for o, _ in objects])
            left, top, width, height = frame_for(points, light, right, up, ppu)
            scene.render.resolution_x = width * ss
            scene.render.resolution_y = height * ss
            cam.data.ortho_scale = max(width, height) / ppu
            centre = right * ((left + width / 2) / ppu) - up * ((top + height / 2) / ppu)
            cam.location = centre + back * CAMERA_DISTANCE
            bpy.context.view_layer.update()

            distances = [(p - cam.location).dot(forward) for p in points]
            near, far = min(distances) - 0.3, max(distances) + 0.3
            depth = (cam.location.copy(), forward, near, far)
            made = assign_materials(objects, cfg, light, depth)

            name = variant_name(seed, yaw, state)
            writer.directory = str(out)
            plane.hide_render = True
            for obj, _ in objects:
                obj.visible_camera = True
            writer.file_name = f"{name}_obj_"
            bpy.ops.render.render()
            plane.hide_render = False
            for obj, _ in objects:
                obj.visible_camera = False
            writer.file_name = f"{name}_shd_"
            bpy.ops.render.render()

            levels_per_metre = 255 * 0.92 / (far - near)  # the depth pass maps near..far to 1..0.08
            meta.append({"name": name, "seed": seed, "yaw": yaw, "state": state,
                         "model": model_meta, "width": width,
                         "height": height, "anchor": [-left, -top],
                         "depth_threshold": cfg["outline_depth_m"] * levels_per_metre,
                         "shadow_lit": SHADOW_LIT * 255 * light.z})
            for mat in made.values():
                bpy.data.materials.remove(mat)
            print(f"RENDERED {name} {width}x{height}", flush=True)
    first = variant_name(*variants[0])
    (out / f"variants_{first}.json").write_text(json.dumps(meta, indent=2))
    print("LANDSCAPE_DONE", flush=True)


if __name__ == "__main__":
    main()
