"""Turn Blender passes into one true-pixel frame (imported by export_rigged.py).

Each final pixel takes the most common material band among its samples. Cast
shadows, interior contours, and a one-pixel outline are then applied.
"""
import cv2
import numpy as np
from PIL import Image

PREVIEW_BG = (116, 128, 112)
SHADOW_LIMIT = 6        # 8-bit direct light below this counts as cast shadow
SHADOW_STEPS = 1        # colour bands to darken inside a cast shadow


def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


class Palette:
    """Index 0 is transparent, 1 is the outline, then four bands per ramp."""

    def __init__(self, cfg):
        self.names = list(cfg["ramps"])
        self.colors = [(0, 0, 0), rgb(cfg["outline"]["color"])]
        for name in self.names:
            self.colors += [rgb(c) for c in cfg["ramps"][name]]
        self.array = np.array(self.colors, dtype=np.uint8)
        self.ink = 2 + self.names.index("ink") * 4

    def classify(self, image):
        """The palette index of each pixel: the nearest band colour, or 0 where transparent.
        Only the opaque pixels are classified, which are usually a small part of the render."""
        data = np.asarray(image.convert("RGBA"))
        labels = np.zeros(data.shape[:2], dtype=np.int64)
        solid = data[..., 3] >= 128
        pixels = data[solid]
        packed = (pixels[:, 0].astype(np.uint32) << 16) | (pixels[:, 1].astype(np.uint32) << 8) | pixels[:, 2]
        unique, inverse = np.unique(packed, return_inverse=True)
        values = np.stack([(unique >> 16) & 255, (unique >> 8) & 255, unique & 255], axis=1).astype(np.int32)
        choices = self.array[2:].astype(np.int32)
        nearest = ((values[:, None] - choices[None]) ** 2).sum(-1).argmin(1) + 2
        labels[solid] = nearest[inverse]
        return labels


def cell_mean(values, weights, block):
    rows, cols = values.shape[0] // block, values.shape[1] // block
    total = (values * weights).reshape(rows, block, cols, block).sum((1, 3))
    count = weights.reshape(rows, block, cols, block).sum((1, 3))
    return total / np.maximum(count, 1)


def neighbors(array):
    """Yield the array shifted one pixel in each of the four directions."""
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
        moved = np.roll(array, step, axis)
        if axis == 0:
            moved[0 if step == 1 else -1, :] = 0
        else:
            moved[:, 0 if step == 1 else -1] = 0
        yield moved


def build_frame(folder, frame, palette, size, threshold):
    """One square character frame from its three passes."""
    source, depth, lit = load_passes(folder, frame, palette)
    return reduce_passes(source, depth, lit, size, size, palette, threshold)


def load_passes(folder, frame, palette):
    source = palette.classify(Image.open(folder / f"{frame}_toon.png"))
    depth = np.array(Image.open(folder / f"{frame}_depth.png").convert("L"), dtype=np.float32)
    lit = np.array(Image.open(folder / f"{frame}_lit.png").convert("L"), dtype=np.float32)
    return source, depth, lit


def reduce_passes(source, depth, lit, width, height, palette, threshold, outline=True,
                  as_labels=False, with_depth=False):
    """Reduce the passes to a width x height pixel-art image (the render is a whole multiple).

    outline=False skips the interior contours and the outer outline (for ground decoration);
    outline="inside" only the outer one (for pieces that are laid side by side as one thing).
    as_labels=True returns the palette index per pixel instead of an image, and with_depth
    also returns each pixel's closeness to the camera (0 to 255, larger is nearer).
    """
    block = source.shape[1] // width

    cell_y, cell_x = np.indices(source.shape) // block
    count = len(palette.colors)
    votes = np.bincount(((cell_y * width + cell_x) * count + source).ravel(),
                        minlength=height * width * count).reshape(height, width, count)
    labels = votes.argmax(2)
    opaque = labels > 0

    weights = (source > 0).astype(np.float32)
    cell_depth = cell_mean(depth, weights, block)
    shadowed = cell_mean((lit < SHADOW_LIMIT).astype(np.float32), weights, block) >= 0.5
    # A small median filter removes isolated shadow specks that shimmer in motion.
    shadowed = cv2.medianBlur(shadowed.astype(np.uint8) * 255, 3) > 0

    # Cast shadows: step down within each material's own ramp.
    band = (labels - 2) % 4
    target = opaque & shadowed & (labels != palette.ink) & (labels >= 2)
    result = labels.copy()
    result[target] = labels[target] - np.minimum(band[target], SHADOW_STEPS)

    if not outline:
        if as_labels:
            return result
        pixels = palette.array[result]
        alpha = np.where(result > 0, 255, 0).astype(np.uint8)
        return Image.fromarray(np.dstack([pixels, alpha]), "RGBA")

    # Interior contours: darken the farther pixel at a depth break.
    contour = np.zeros_like(opaque)
    for moved_depth, moved_opaque in zip(neighbors(cell_depth), neighbors(opaque)):
        contour |= opaque & moved_opaque & (moved_depth - cell_depth > threshold)
    line = contour & (labels >= 2)
    result[line] = 2 + ((labels[line] - 2) // 4) * 4

    # Outer outline on the transparent pixels touching the character.
    edge = np.zeros_like(opaque)
    for moved in neighbors(opaque):
        edge |= moved
    if outline != "inside":
        result[edge & ~opaque] = 1
    if as_labels:
        return (result, cell_depth) if with_depth else result

    pixels = palette.array[result]
    alpha = np.where(result > 0, 255, 0).astype(np.uint8)
    return Image.fromarray(np.dstack([pixels, alpha]), "RGBA")


def masked_frame(folder, frame, palette, size, threshold, mask):
    """A base frame that may hold stand-in shapes drawn in the mask material (the horse
    under a rider, kit/biped/riding.py): built like any frame, then the mask's pixels are
    dropped. Where the character is in front of the stand-in, the dropped pixel becomes an
    outline, so the character stays outlined against what the game draws underneath; where
    the stand-in is in front, the character's edge was already darkened as a depth break.
    Without mask pixels this is exactly build_frame."""
    source, depth, lit = load_passes(folder, frame, palette)
    labels, closeness = reduce_passes(source, depth, lit, size, size, palette, threshold,
                                      as_labels=True, with_depth=True)
    first = 2 + palette.names.index(mask) * 4
    masked = (labels >= first) & (labels < first + 4)
    if masked.any():
        body = (labels >= 2) & ~masked
        front = np.zeros_like(body)
        for moved_body, moved_close in zip(neighbors(body), neighbors(closeness)):
            front |= moved_body & (moved_close > closeness)
        labels[masked] = 0
        labels[masked & front] = 1
        # The outline around the stand-in's own silhouette goes with it.
        near = np.zeros_like(body)
        for moved in neighbors(body):
            near |= moved
        labels[(labels == 1) & ~near & ~(masked & front)] = 0
    pixels = palette.array[labels]
    alpha = np.where(labels > 0, 255, 0).astype(np.uint8)
    return Image.fromarray(np.dstack([pixels, alpha]), "RGBA")


def layer_frame(folder, frame, palette, size, threshold, mask):
    """One frame of a layer (gear drawn over the base sheet in the game): built like any
    frame, then the base's pixels, which were rendered in the mask material, are dropped,
    along with outline pixels that only bordered the base. What is left is the gear where it
    shows in front of the body, outlined where it meets the background.

    mask is the palette name of the mask material. Returns the frame and its depth image: each
    gear pixel's closeness to the camera (1 to 255, larger is nearer; 0 where there is no
    gear), so the game can show the nearest of several layers worn at once. An outline pixel
    takes the depth of the gear it borders."""
    source, depth, lit = load_passes(folder, frame, palette)
    labels, closeness = reduce_passes(source, depth, lit, size, size, palette, threshold,
                                      as_labels=True, with_depth=True)
    first = 2 + palette.names.index(mask) * 4
    masked = (labels >= first) & (labels < first + 4)
    labels[masked] = 0
    gear = labels >= 2
    near = np.zeros_like(gear)
    for moved in neighbors(gear):
        near |= moved
    labels[(labels == 1) & ~near] = 0
    pixels = palette.array[labels]
    alpha = np.where(labels > 0, 255, 0).astype(np.uint8)
    near_depth = np.where(gear, np.clip(np.rint(closeness), 1, 255), 0).astype(np.uint8)
    edge_depth = near_depth.copy()
    for moved in neighbors(near_depth):
        edge_depth = np.maximum(edge_depth, moved)
    near_depth[labels == 1] = edge_depth[labels == 1]
    return (Image.fromarray(np.dstack([pixels, alpha]), "RGBA"),
            Image.fromarray(near_depth, "L"))
