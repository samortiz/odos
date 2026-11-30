"""Shared Blender helpers: materials, the primitive Builder, and the isometric scene."""
import math

import addon_utils
import bpy
from mathutils import Vector

# Model rotation per screen direction; the model faces -Y at 0 and the camera sits at 45°,
# so "s" (45°) faces the viewer and the diagonals line up with the world axes.
FACING = {"sw": 0.0, "s": 45.0, "se": 90.0, "e": 135.0,
          "ne": 180.0, "n": 225.0, "nw": 270.0, "w": 315.0}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(value):
    value = value.lstrip("#")
    return tuple(srgb_to_linear(int(value[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def new_material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.node_tree.nodes.clear()
    return mat


def add_depth(nodes, links, cam_loc, forward, near, far):
    """Return a value socket: closeness to the orthographic camera plane (1 is near)."""
    geo = nodes.new("ShaderNodeNewGeometry")
    sub = nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = cam_loc
    dot = nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = forward
    remap = nodes.new("ShaderNodeMapRange")
    remap.clamp = True
    remap.inputs["From Min"].default_value = near
    remap.inputs["From Max"].default_value = far
    remap.inputs["To Min"].default_value = 1.0
    remap.inputs["To Max"].default_value = 0.08
    links.new(geo.outputs["Position"], sub.inputs[0])
    links.new(sub.outputs[0], dot.inputs[0])
    links.new(dot.outputs["Value"], remap.inputs["Value"])
    return remap.outputs[0]


class Builder:
    def __init__(self, colors):
        self.colors = colors
        self.meshes = []  # (object, colour key)

    def pivot(self, name, parent, loc):
        obj = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        obj.location = loc
        obj.rotation_mode = "XYZ"
        return obj

    def _finish(self, obj, parent, loc, scale, rot, color):
        obj.parent = parent
        obj.location = loc
        obj.scale = scale
        obj.rotation_euler = rot
        bpy.ops.object.shade_smooth()
        self.meshes.append((obj, color))
        return obj

    def ball(self, parent, loc, scale, color, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16)
        return self._finish(bpy.context.object, parent, loc, scale, rot, color)

    def cyl(self, parent, loc, scale, color, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=1)
        return self._finish(bpy.context.object, parent, loc, scale, rot, color)

    def box(self, parent, loc, scale, color, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1)
        obj = bpy.context.object
        bevel = obj.modifiers.new("bevel", "BEVEL")
        bevel.width = 0.035 / max(scale)
        bevel.segments = 3
        return self._finish(obj, parent, loc, scale, rot, color)

    def limb(self, parent, length, r_top, r_bottom, color):
        """A tapered capsule hanging down from the parent pivot."""
        bpy.ops.mesh.primitive_cone_add(
            vertices=24, radius1=r_bottom, radius2=r_top, depth=length)
        self._finish(bpy.context.object, parent, (0, 0, -length / 2), (1, 1, 1), (0, 0, 0), color)
        self.ball(parent, (0, 0, 0), (r_top,) * 3, color)
        self.ball(parent, (0, 0, -length), (r_bottom,) * 3, color)


def cone(b, parent, loc, r_bottom, r_top, depth, color, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r_bottom, radius2=r_top, depth=depth)
    return b._finish(bpy.context.object, parent, loc, scale, rot, color)


def torus(b, parent, loc, major, minor, color, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=40, minor_segments=10, major_radius=major, minor_radius=minor)
    return b._finish(bpy.context.object, parent, loc, scale, rot, color)


def setup_scene(cfg):
    scene = bpy.context.scene
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj)
    addon_utils.enable("cycles", default_set=False)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.render.film_transparent = True
    size = cfg["sprite"]["render_size"]
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.42
    scene.world = world

    c = cfg["camera"]
    elev, azim = math.radians(c["elevation_deg"]), math.radians(c["azimuth_deg"])
    cam_data = bpy.data.cameras.new("iso")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = c["ortho_scale"]
    cam = bpy.data.objects.new("iso", cam_data)
    scene.collection.objects.link(cam)
    dist = 8.0
    target = Vector((0, 0, c["target_z"]))
    cam.location = target + Vector((math.sin(azim) * math.cos(elev) * dist,
                                    -math.cos(azim) * math.cos(elev) * dist,
                                    math.sin(elev) * dist))
    cam.rotation_euler = (math.pi / 2 - elev, 0, azim)
    scene.camera = cam
    bpy.context.view_layer.update()

    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 2.6
    sun.angle = math.radians(25)
    sun_obj = bpy.data.objects.new("sun", sun)
    scene.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(50), math.radians(-18), math.radians(5))
    return scene, cam


def pass_writer(scene):
    """Route the light image and the toon and depth AOVs to three PNG files per render."""
    layer = scene.view_layers[0]
    for name, kind in (("toon", "COLOR"), ("depth", "VALUE")):
        aov = layer.aovs.add()
        aov.name, aov.type = name, kind
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    tree = bpy.data.node_groups.new("passes", "CompositorNodeTree")
    scene.compositing_node_group = tree
    layers = tree.nodes.new("CompositorNodeRLayers")
    writer = tree.nodes.new("CompositorNodeOutputFile")
    writer.format.media_type = "IMAGE"
    writer.format.file_format = "PNG"
    writer.format.color_mode = "RGBA"
    writer.format.color_depth = "8"
    writer.save_as_render = True  # with the Raw view, values are written unchanged
    writer.file_output_items.clear()
    for name, source in (("toon", "toon"), ("depth", "depth"), ("lit", "Image")):
        writer.file_output_items.new("RGBA", name)
        tree.links.new(layers.outputs[source], writer.inputs[name])
    return writer
