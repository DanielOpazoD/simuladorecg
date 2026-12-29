"""Extract the outer surface of the mean Rodero heart (Zenodo 4593739).

Input: public/anatomy from DanielOpazoD/echotwin-tte at
76f48b4f8534662767aafd73f1675dc6129101ad. See public/anatomy/README.md
for attribution, transformations, dependencies and reproduction instructions.
"""

import argparse
import hashlib
import json
import struct
from pathlib import Path

import fast_simplification
import numpy as np
import scipy.ndimage as nd
import trimesh
from skimage.measure import marching_cubes

CHECKSUMS = {
    "json": "f1d49a15ad95cc3c701bfd4efba4fac0b4053816e8275a3350674ed0c9adbff4",
    "runs": "b4e8574cf4e5688aa6ca2f9aedb91955ed9d12a0c3af83849876e08149b48fbc",
}
# Input labels (volumeHeart.ts) grouped by the anatomical region of the
# outer wall. Lumina assign no extra surfaces or independent triangles.
REGIONS = (
    (1, 7, 31), (2, 8, 32), (3, 11, 18, 33), (4, 34),
    (5, 9, 35), (6, 10, 36),
    (12, 13, 14, 15, 19, 20, 21, 22), (16, 23), (17, 24),
)
OUTPUT = Path(__file__).resolve().parents[1] / "public/anatomy/heart.bin"


def read_volume(source):
    files = {}
    for ext, checksum in CHECKSUMS.items():
        content = (source / f"rodero-mean.{ext}").read_bytes()
        if hashlib.sha256(content).hexdigest() != checksum:
            raise ValueError(f"Unexpected rodero-mean.{ext} source")
        files[ext] = content

    meta = json.loads(files["json"])
    # One byte for the label followed by an unsigned little-endian varint.
    raw = iter(files["runs"])
    voxels = bytearray()
    for label in raw:
        length = shift = 0
        while True:
            b = next(raw)
            length += (b & 127) << shift
            if b < 128:
                break
            shift += 7
        voxels.extend(bytes([label]) * length)
    # The source has 1 mm spacing, x varying fastest. origin is the corner.
    labels = np.frombuffer(voxels, dtype="u1").reshape(meta["dims"], order="F")
    return labels, np.array(meta["origin"]) + 0.5


def make_surface(labels, origin):
    pad = 5
    # Enclose the four cavities while retaining the hollow cut ends of the
    # aorta and pulmonary trunk (35, 36), down to their valve planes.
    shell = np.pad((labels > 0) & (labels < 35), pad)
    solid = nd.binary_fill_holes(nd.binary_closing(shell)).astype("f")
    # Suppress the voxel staircase on broad walls without blurring the
    # narrow rim of either vessel or filling its lumen.
    walls = np.isin(labels, [1, 2, 3, 4, 31, 32, 33, 34])
    support = nd.gaussian_filter(np.pad(walls.astype("f"), pad), 3.0)
    fine = nd.gaussian_filter(solid, 1.05)
    broad = nd.gaussian_filter(solid, 2.15)
    field = fine + (broad - fine) * np.clip((support - 0.1) / 0.35, 0, 1)
    vertices, faces, _, _ = marching_cubes(
        field, 0.5, gradient_direction="ascent", allow_degenerate=False
    )
    vertices, faces = fast_simplification.simplify(
        vertices + origin - pad, faces.astype(np.int32), target_count=51_000, agg=5
    )
    mesh = trimesh.Trimesh(vertices, faces, process=False)
    trimesh.smoothing.filter_taubin(mesh, lamb=0.5, nu=0.53, iterations=24)
    # Check the same precision and winding that the web renderer receives.
    mesh = trimesh.Trimesh(mesh.vertices.astype("<f4"), mesh.faces, process=False)
    if not mesh.is_volume or mesh.body_count != 1 or mesh.euler_number != 2:
        raise ValueError("Expected one closed, outward-oriented manifold")
    if mesh.area_faces.min() <= 1e-6 or not np.isfinite(mesh.vertices).all():
        raise ValueError("Invalid or degenerate triangle")
    centres = mesh.triangles_center - origin + pad
    delta = 0.5 * mesh.face_normals
    inside = nd.map_coordinates(field, (centres - delta).T, order=1)
    outside = nd.map_coordinates(field, (centres + delta).T, order=1)
    if not np.all(inside > outside):
        raise ValueError(f"{np.sum(inside <= outside)} normals disagree with volume")
    return mesh


def vertex_labels(labels, xyz):
    # Vote by local support to avoid isolated vertex colours at tissue borders.
    weights = []
    for region in REGIONS:
        nearby = nd.gaussian_filter(np.isin(labels, region).astype("f"), 1.4)
        weights.append(nd.map_coordinates(nearby, xyz.T, order=1))
    parts = np.argmax(weights, axis=0) + 1
    if np.min(np.max(weights, axis=0)) <= 0 or len(np.unique(parts)) != len(REGIONS):
        raise ValueError("Missing anatomical region")
    return parts.astype("u1")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="echotwin-tte/public/anatomy")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    labels, origin = read_volume(args.source)
    mesh = make_surface(labels, origin)
    parts = vertex_labels(labels, mesh.vertices - origin)
    data = (
        struct.pack("<II", len(mesh.vertices), mesh.faces.size)
        + mesh.vertices.astype("<f4").tobytes()
        + mesh.faces.astype("<u4").tobytes()
        + parts.tobytes()
    )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(data)
    print(f"{len(mesh.vertices)} vertices, {len(mesh.faces)} faces, {len(data)} bytes")
    print(f"SHA-256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
