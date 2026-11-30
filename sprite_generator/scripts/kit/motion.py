"""Helpers shared by the procedural animators (imported inside Blender)."""
import math

from mathutils import Vector

DOWN = Vector((0, 0, -1))


def smooth(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def bump(x, start, peak, end):
    """0 before start, rising smoothly to 1 at peak, falling back to 0 at end."""
    if x <= start or x >= end:
        return 0.0
    return smooth((x - start) / (peak - start)) if x < peak else 1 - smooth((x - peak) / (end - peak))


def measure_slip(animator, poses, tips, step):
    """Worst movement of a planted foot between frames, after removing the body's travel.

    tips() returns {leg: world position} for the current pose; step is the travel per frame.
    """
    positions = []
    for local, hip in poses:
        animator.apply(local, hip)
        positions.append(tips())
    # A foot this close to the floor counts as planted; small bodies lift their feet less.
    ground = min(point.z for frame in positions for point in frame.values()) \
        + 0.01 * getattr(animator, "size", 1.0)
    worst = 0.0
    for index, frame in enumerate(positions):
        following = positions[(index + 1) % len(positions)]
        for leg, point in frame.items():
            if point.z < ground and following[leg].z < ground:
                worst = max(worst, (following[leg] - point - Vector((0, step, 0))).length)
    return worst


def aim(direction_local):
    """The rotation that turns a joint's hanging (-Z) axis to this local direction."""
    return DOWN.rotation_difference(direction_local.normalized())


def two_bone(top, target, upper, lower, pole):
    """Knee and ankle for a two-segment limb reaching from top toward target."""
    span = target - top
    distance = min(span.length, upper + lower - 1e-4)
    along = span.normalized()
    cos = (upper ** 2 + distance ** 2 - lower ** 2) / (2 * upper * distance)
    cos = max(-1.0, min(1.0, cos))
    side = (pole - along * pole.dot(along)).normalized()
    knee = top + along * upper * cos + side * upper * math.sqrt(1 - cos * cos)
    return knee, top + along * distance
