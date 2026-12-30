#!/usr/bin/env python3
"""Verify the bundled Poly Haven Service Pistol glTF and every external dependency."""
import hashlib
import json
import pathlib
import sys

source = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path("public/assets/weapons/service-pistol/service_pistol_1k.gltf")
root = source.parent
doc_bytes = source.read_bytes()
expected_md5 = {
    "service_pistol_1k.gltf": "2c191ca39d102066b0e6b1021f38fc69",
    "service_pistol.bin": "d9113b4f3c452ccb58698fde28450546",
    "textures/service_pistol_arm_1k.jpg": "c5ffe4a53cfb9ab9ceb18c44d5b6270f",
    "textures/service_pistol_diff_1k.jpg": "9954be782e3d946c1c73d7d4f476687e",
    "textures/service_pistol_nor_gl_1k.jpg": "208b6ba1dadddf152899337a0249a158",
}
def check_hash(relative, payload):
    actual = hashlib.md5(payload).hexdigest()
    assert actual == expected_md5[relative], f"MD5 mismatch for {relative}: {actual}"
    print(f"PASS MD5 {relative}")

check_hash(source.name, doc_bytes)
doc = json.loads(doc_bytes)
assert doc.get("asset", {}).get("version") == "2.0"
accessors = doc.get("accessors", [])
triangles = 0
for mesh in doc.get("meshes", []):
    for primitive in mesh.get("primitives", []):
        if primitive.get("mode", 4) == 4:
            index = primitive.get("indices")
            position = primitive.get("attributes", {}).get("POSITION")
            triangles += (accessors[index]["count"] // 3) if index is not None else (accessors[position]["count"] // 3)
assert len(doc.get("meshes", [])) == 11
assert len(doc.get("materials", [])) == 1
assert len(doc.get("textures", [])) == 3
assert triangles == 27548, f"Unexpected triangle count: {triangles}"
node_names = {node.get("name") for node in doc.get("nodes", [])}
for name in ("service_pistol_pistol_b", "service_pistol_slide_b", "service_pistol_hammer_b", "service_pistol_trigger_b"):
    assert name in node_names, f"Missing wooden-grip component: {name}"
for relative, expected in expected_md5.items():
    path = root / relative
    assert path.is_file(), f"Missing dependency: {relative}"
    payload = path.read_bytes()
    check_hash(relative, payload)
for buffer in doc.get("buffers", []):
    path = root / buffer["uri"]
    assert path.stat().st_size == buffer["byteLength"], f"Buffer size mismatch: {path}"
for image in doc.get("images", []):
    assert (root / image["uri"]).is_file(), f"Missing image: {image['uri']}"
print(f"PASS: Poly Haven pistol glTF 2.0, {triangles:,} triangles, 11 meshes, 1 material, 3 textures and all dependencies verified.")
