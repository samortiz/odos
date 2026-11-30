"""Model: landscape geometry gathered per material role (imported inside Blender).

Shapes are collected as plain vertex and face lists, one set per role, and each role becomes
a single mesh at the end (bmesh operators cost time in proportion to the whole mesh, so
thousands of them on one growing mesh would be very slow). A whole tree is two objects.
A role can hold more than one material slot (a rock's stone and moss), chosen per face.
Ground level is z = 0; the asset's ground point is the origin.

Ground swatches also have a lattice: the two world vectors (a, b) over which the swatch
repeats. A ground generator builds one lattice cell, placing things with at(u, v) for u and
v from 0 to 1; the renderer copies the cell around it so the swatch tiles without seams.
"""
import math
from functools import lru_cache

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

UP = Vector((0.0, 0.0, 1.0))


@lru_cache(maxsize=None)
def unit_icosphere(subdivisions):
    """Vertices and faces of an icosphere of radius 1, made once per subdivision level."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1.0)
    verts = [tuple(v.co) for v in bm.verts]
    bm.verts.index_update()
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, faces


class Part:
    """One role's geometry: vertices, faces, and per-face smoothing and material slot."""

    def __init__(self, slots):
        self.slots = slots
        self.verts = []
        self.faces = []
        self.smooth = []
        self.material = []


class Model:
    def __init__(self, rng):
        self.rng = rng
        self.parts = {}    # role -> Part
        # Noise is fixed per seed by moving the sample point, not by reseeding.
        self.offset = Vector([rng.uniform(-500.0, 500.0) for _ in range(3)])
        self.lattice = None  # (a, b) for ground swatches
        self.meta = {}       # facts for the game, such as door points (local metres, yaw 0)

    # ---- building blocks ------------------------------------------------------

    def part(self, role, slots=None):
        if role not in self.parts:
            self.parts[role] = Part(slots or [role])
        return self.parts[role]

    def add(self, role, verts, faces, smooth=True, material=0, slots=None):
        """Add vertices (Vectors or tuples) and faces (indices into verts) to a role.

        smooth and material are one value for every face, or a list with one per face;
        material is a slot index.
        """
        if role in getattr(self, "drop", ()):
            return
        part = self.part(role, slots)
        base = len(part.verts)
        part.verts += [tuple(v) for v in verts]
        part.faces += [tuple(base + i for i in face) for face in faces]
        part.smooth += smooth if isinstance(smooth, list) else [smooth] * len(faces)
        part.material += material if isinstance(material, list) else [material] * len(faces)

    def noise(self, point, frequency):
        """Smooth noise, roughly -1 to 1, fixed to the seed."""
        return noise.noise(Vector(point) * frequency + self.offset)

    def direction(self, azimuth, rise):
        """A unit vector at a compass angle and an angle up from horizontal (radians)."""
        return Vector((math.cos(rise) * math.cos(azimuth), math.cos(rise) * math.sin(azimuth),
                       math.sin(rise)))

    def segment(self, role, start, end, r_start, r_end, sides=10, smooth=True):
        """A tapered, capped cylinder from start to end."""
        start, end = Vector(start), Vector(end)
        axis = end - start
        turn = UP.rotation_difference(axis.normalized()).to_matrix()
        verts = []
        for z, r in ((0.0, r_start), (axis.length, r_end)):
            for k in range(sides):
                angle = math.tau * k / sides
                verts.append(start + turn @ Vector((math.cos(angle) * r, math.sin(angle) * r, z)))
        faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)]
        faces += [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]  # flat caps
        self.add(role, verts, faces, smooth=[smooth] * sides + [False, False])

    def icosphere(self, subdivisions, matrix):
        """Icosphere vertices placed by a matrix, and its faces (indices from 0)."""
        verts, faces = unit_icosphere(subdivisions)
        return [matrix @ Vector(v) for v in verts], faces

    def blob(self, role, center, radius, scale=(1.0, 1.0, 1.0), rough=0.15, frequency=None,
             subdivisions=3, smooth=True):
        """A lumpy sphere: an icosphere pushed in and out by noise."""
        center = Vector(center)
        shape = (Matrix.Translation(center) @ Matrix.Diagonal(Vector(scale)).to_4x4()
                 @ Matrix.Scale(radius, 4))
        verts, faces = self.icosphere(subdivisions, shape)
        frequency = frequency or 1.6 / radius
        for vert in verts:
            out = vert - center
            if out.length > 1e-6:
                vert += out.normalized() * radius * rough * self.noise(vert, frequency)
        self.add(role, verts, faces, smooth=smooth)

    def box(self, role, center, size, ux=(1, 0, 0), uy=(0, 1, 0), material=0, slots=None):
        """A box: centre, full size along its axes (ux, uy, and their cross product, which
        points up for the defaults). Faces wind outward, so normals light correctly."""
        c = Vector(center)
        ux = Vector(ux).normalized()
        uy = Vector(uy).normalized()
        uz = ux.cross(uy).normalized()
        hx, hy, hz = (v / 2 for v in size)
        verts = []
        for z in (-hz, hz):
            for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)):
                verts.append(c + ux * x + uy * y + uz * z)
        faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self.add(role, verts, faces, smooth=False, material=material, slots=slots)

    def prism(self, role, outline, x0, x1, material=0, slots=None, smooth=False):
        """An outline in the (y, z) plane, counter-clockwise seen from +x, extruded from x0
        to x1: a gable roof's cross-section, a triangle of gable wall."""
        n = len(outline)
        verts = [(x0, y, z) for y, z in outline] + [(x1, y, z) for y, z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        faces += [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
        self.add(role, verts, faces, smooth=smooth, material=material, slots=slots)

    def solid(self, role, verts, faces, material=0, slots=None, smooth=False):
        """A closed mesh given directly; faces must wind counter-clockwise seen from outside."""
        self.add(role, verts, faces, smooth=smooth, material=material, slots=slots)

    # ---- ground swatches ------------------------------------------------------

    def at(self, u, v, z=0.0):
        """A point in the lattice cell: u along a, v along b (0 to 1), z above the ground."""
        a, b = self.lattice
        return a * u + b * v + Vector((0.0, 0.0, z))

    def area(self):
        """The lattice cell's area in square metres, to turn densities into counts."""
        a, b = self.lattice
        return abs(a.x * b.y - a.y * b.x)

    def count(self, per_square_metre):
        return int(round(per_square_metre * self.area()))

    def waves(self, amplitude, terms=7, top=4):
        """A height function h(u, v) that repeats over the lattice: a sum of waves with
        whole-number frequencies, so the ground meets its own copies without a step."""
        rng = self.rng
        waves = []
        for _ in range(terms):
            m = n = 0
            while m == 0 and n == 0:
                m, n = rng.randint(-top, top), rng.randint(-top, top)
            waves.append((m, n, rng.uniform(0, math.tau), rng.uniform(0.4, 1.0)))
        total = sum(w for *_, w in waves)

        def height(u, v):
            return amplitude * sum(w * math.sin(math.tau * (m * u + n * v) + phase)
                                   for m, n, phase, w in waves) / total
        return height

    def ground(self, role, height, cells=160):
        """A grid over one lattice cell, raised by height(u, v), facing up."""
        verts = [self.at(i / cells, j / cells, height(i / cells, j / cells))
                 for j in range(cells + 1) for i in range(cells + 1)]
        a, b = self.lattice
        upward = a.cross(b).z > 0
        row = cells + 1
        faces = []
        for j in range(cells):
            for i in range(cells):
                quad = (j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i)
                faces.append(quad if upward else tuple(reversed(quad)))
        self.add(role, verts, faces, smooth=True)

    # ---- finishing ------------------------------------------------------------

    def finish(self, root):
        """Turn each role's geometry into one object under root. Returns [(object, slots)]."""
        made = []
        for role, part in self.parts.items():
            if not part.faces:
                continue
            mesh = bpy.data.meshes.new(role)
            mesh.from_pydata(part.verts, [], part.faces)
            mesh.polygons.foreach_set("use_smooth", part.smooth)
            mesh.polygons.foreach_set("material_index", part.material)
            mesh.update()
            obj = bpy.data.objects.new(role, mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj.parent = root
            made.append((obj, part.slots))
        self.parts.clear()
        return made
