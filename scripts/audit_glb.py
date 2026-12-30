#!/usr/bin/env python3
"""Inspect GLB container and report scene, mesh, skin and animation metadata."""
import json
import pathlib
import struct
import sys

def inspect(path):
    data = pathlib.Path(path).read_bytes()
    if len(data) < 20 or data[:4] != b"glTF":
        raise SystemExit(f"{path}: not a GLB container")
    magic, version, total = struct.unpack_from("<4sII", data, 0)
    if version != 2 or total != len(data):
        raise SystemExit(f"{path}: invalid GLB header version={version} declared={total} actual={len(data)}")
    offset = 12
    document = None
    while offset + 8 <= len(data):
        size, kind = struct.unpack_from("<I4s", data, offset)
        offset += 8
        chunk = data[offset:offset + size]
        offset += size
        if kind == b"JSON":
            document = json.loads(chunk.decode("utf-8").rstrip(" \0"))
            break
    if document is None:
        raise SystemExit(f"{path}: missing JSON chunk")
    accessors = document.get("accessors", [])
    meshes = document.get("meshes", [])
    triangles = 0
    for mesh in meshes:
        for primitive in mesh.get("primitives", []):
            mode = primitive.get("mode", 4)
            if mode == 4:
                index = primitive.get("indices")
                if index is not None:
                    triangles += accessors[index].get("count", 0) // 3
                else:
                    position = primitive.get("attributes", {}).get("POSITION")
                    if position is not None:
                        triangles += accessors[position].get("count", 0) // 3
    skins = document.get("skins", [])
    nodes = document.get("nodes", [])
    skin_joint_names = [
        [nodes[index].get("name", f"node-{index}") for index in skin.get("joints", [])]
        for skin in skins
    ]
    animations = []
    for animation in document.get("animations", []):
        animations.append(animation.get("name", "(unnamed)"))
    bone_counts = [len(skin.get("joints", [])) for skin in skins]
    report = {
        "file": pathlib.Path(path).name,
        "bytes": len(data),
        "gltf_version": document.get("asset", {}).get("version"),
        "generator": document.get("asset", {}).get("generator"),
        "scenes": len(document.get("scenes", [])),
        "nodes": len(nodes),
        "node_names": [node.get("name") for node in nodes],
        "meshes": len(meshes),
        "mesh_names": [mesh.get("name") for mesh in meshes],
        "materials": len(document.get("materials", [])),
        "material_names": [material.get("name") for material in document.get("materials", [])],
        "textures": len(document.get("textures", [])),
        "images": len(document.get("images", [])),
        "image_names": [image.get("name") for image in document.get("images", [])],
        "accessors": len(accessors),
        "approx_triangles": triangles,
        "skins": len(skins),
        "skin_joint_counts": bone_counts,
        "skin_joint_names": skin_joint_names,
        "animations": len(animations),
        "animation_names": animations,
        "extensions_used": document.get("extensionsUsed", []),
    }
    print(json.dumps(report, indent=2))
    return report

if __name__ == "__main__":
    arguments = sys.argv[1:]
    require_animated = "--require-animated" in arguments
    filenames = [arg for arg in arguments if arg != "--require-animated"]
    if not filenames:
        raise SystemExit("Usage: audit_glb.py [--require-animated] FILE.glb [...]")
    for filename in filenames:
        report = inspect(filename)
        if require_animated:
            assert report["skins"] == 1 and report["skin_joint_counts"] == [17], "Expected one 17-joint skin"
            assert report["animations"] == 16, "Expected all 16 source animation clips"
            assert report["approx_triangles"] == 19214, "Unexpected creature triangle count"
            assert report["bytes"] == 2255172, "Unexpected source GLB file size"
            print("PASS: bundled CC0 creature rig and animation metadata match the audited source.")
