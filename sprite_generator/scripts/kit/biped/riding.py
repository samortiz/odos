"""Riding: a stand-in for the horse under a rider, drawn in the mask material.

The rider sheet (the explorer on horseback) is drawn in the game over the horse's own sheet.
The stand-in is a rough horse (barrel, neck, head) fixed to the ground point, rendered in the
mask material and dropped from the frames at export (export_toon.masked_frame): wherever it
is in front of the rider (the far leg, a body behind the neck) the rider's pixels are gone,
so the horse drawn underneath shows through. It is a little slimmer than the real horse so
it never swallows the near leg, which lies along the horse's side.

Sizes are measured from the riding horse's sheet (chr_025): back and saddle at about 1.6 m,
belly at 0.95 m, the saddle 0.11 m ahead of the ground point, the neck rising forward to
the head at about 2 m. The character faces -Y.
"""
import math

from kit import part
from character_data import MASK


@part("horse_stand_in")
def part_horse_stand_in(kit, spec):
    b = kit.b
    root = kit.joints["root"]
    width = spec.get("width", 0.22)
    b.ball(root, (0, 0.12, 1.25), (width, 0.8, 0.33), MASK)                           # barrel
    b.cyl(root, (0, -0.78, 1.72), (width * 0.62, 0.17, 0.82), MASK, (math.radians(52), 0, 0))  # neck
    b.ball(root, (0, -1.2, 1.92), (width * 0.5, 0.25, 0.12), MASK, (math.radians(40), 0, 0))   # head
