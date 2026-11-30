"""Toon materials and the weapon-hold angle (imported by render_rigged.py and the kit).

The look follows the art direction in README.md: lived-in high fantasy, 1400s technology.
"""
import math

from render_guides import Builder, add_depth, cone, new_material, torus

HELD_ANGLE = math.radians(55)  # wrist tilt that lifts the blade above the fist's forward line


def add_grain(nodes, links, value, strength, scale, stretch=(1.0, 1.0, 1.0)):
    """Offset a shading value by noise fixed to the part, so cloth texture never swims."""
    coords = nodes.new("ShaderNodeTexCoord")
    size = nodes.new("ShaderNodeAttribute")
    size.attribute_type = "OBJECT"
    size.attribute_name = "scale"
    true_size = nodes.new("ShaderNodeVectorMath")
    true_size.operation = "MULTIPLY"
    # Stretching one axis turns round grain into strands, as for hair.
    streak = nodes.new("ShaderNodeVectorMath")
    streak.operation = "MULTIPLY"
    streak.inputs[1].default_value = stretch
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 0
    centered = nodes.new("ShaderNodeMath")
    centered.operation = "SUBTRACT"
    centered.inputs[1].default_value = 0.5
    amount = nodes.new("ShaderNodeMath")
    amount.operation = "MULTIPLY_ADD"
    amount.inputs[1].default_value = strength
    # Skinned cloth stores rest minus current position, so the weave stays put as it bends.
    # Rigid parts have no such attribute, which reads as zero.
    rest = nodes.new("ShaderNodeAttribute")
    rest.attribute_type = "GEOMETRY"
    rest.attribute_name = "rest_offset"
    fixed = nodes.new("ShaderNodeVectorMath")
    fixed.operation = "ADD"
    links.new(coords.outputs["Object"], true_size.inputs[0])
    links.new(size.outputs["Vector"], true_size.inputs[1])
    links.new(true_size.outputs[0], fixed.inputs[0])
    links.new(rest.outputs["Vector"], fixed.inputs[1])
    links.new(fixed.outputs[0], streak.inputs[0])
    links.new(streak.outputs[0], noise.inputs["Vector"])
    links.new(noise.outputs[0], centered.inputs[0])
    links.new(centered.outputs[0], amount.inputs[0])
    links.new(value, amount.inputs[2])
    return amount.outputs[0]


def srgb_rgba(value):
    """A hex colour as display values; the passes are saved without a view transform."""
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def pass_material(name, ramp, bands, light, depth, grain=0.0, grain_scale=20.0,
                  stretch=(1.0, 1.0, 1.0)):
    """One material that feeds all three passes from a single render.

    The surface is plain white diffuse, so the rendered image is the light and cast-shadow
    pass. The "toon" AOV holds the colour band chosen by the surface's angle to the light,
    and the "depth" AOV holds closeness to the camera. depth is (cam_loc, forward, near, far).
    """
    mat = new_material(name)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    bsdf.inputs["Color"].default_value = (1, 1, 1, 1)
    links.new(bsdf.outputs[0], out.inputs["Surface"])

    geo = nodes.new("ShaderNodeNewGeometry")
    dot = nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = light
    remap = nodes.new("ShaderNodeMapRange")
    remap.inputs["From Min"].default_value = -1
    remap.inputs["From Max"].default_value = 1
    color_ramp = nodes.new("ShaderNodeValToRGB")
    elements = color_ramp.color_ramp.elements
    color_ramp.color_ramp.interpolation = "CONSTANT"
    elements[0].position = 0.0
    elements[0].color = srgb_rgba(ramp[0])
    elements[1].position = (bands[0] + 1) / 2
    elements[1].color = srgb_rgba(ramp[1])
    for threshold, color in zip(bands[1:], ramp[2:]):
        element = elements.new((threshold + 1) / 2)
        element.color = srgb_rgba(color)
    links.new(geo.outputs["Normal"], dot.inputs[0])
    shade = dot.outputs["Value"]
    if grain:
        shade = add_grain(nodes, links, shade, grain, grain_scale, stretch)
    links.new(shade, remap.inputs["Value"])
    links.new(remap.outputs[0], color_ramp.inputs["Fac"])
    toon = nodes.new("ShaderNodeOutputAOV")
    toon.aov_name = "toon"
    links.new(color_ramp.outputs["Color"], toon.inputs["Color"])
    closeness = nodes.new("ShaderNodeOutputAOV")
    closeness.aov_name = "depth"
    links.new(add_depth(nodes, links, *depth), closeness.inputs["Value"])
    return mat
