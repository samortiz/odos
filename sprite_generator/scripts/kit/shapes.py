"""Primitive shapes every kit body and part is built from (imported inside Blender).

Builder places spheres (ball), cylinders (cyl), bevelled boxes (box), and tapered capsules
(limb) on pivots; cone and torus add the other two shapes. Every shape is recorded with its
material name so the renderer can colour it.
"""
from render_guides import Builder, cone, torus

__all__ = ["Builder", "cone", "torus"]
