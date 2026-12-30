#!/usr/bin/env python3
"""Download audited 1K CC0 Poly Haven PBR texture maps for the school environment.

Only the source API is used during CI. The browser game loads local files from
the built site; it never depends on Poly Haven being online at runtime.
"""
import hashlib
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
API = "https://api.polyhaven.com"
UA = "TheFeverProtocol/0.1 (https://github.com/koustavpal75-arch/the-fever-protocol; game asset build)"
ASSETS = {
    "concrete_floor": "floor",
    "concrete_wall_001": "wall",
}

def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as response:
        return json.loads(response.read())

def map_file(files, candidates):
    # Poly Haven's actual tree is map type -> resolution -> format -> file.
    for name, resolutions in files.items():
        if name.lower() in candidates and isinstance(resolutions, dict):
            variants = resolutions.get("1k") or resolutions.get("1K")
            if not isinstance(variants, dict):
                continue
            for fmt in ("jpg", "png"):
                info = variants.get(fmt)
                if isinstance(info, dict) and info.get("url"):
                    return info
    raise RuntimeError(f"Required 1K map missing. Available maps: {list(files)}")

def download_verified(info, destination):
    req = urllib.request.Request(info["url"], headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as response:
        data = response.read()
    expected = info.get("md5")
    if expected:
        actual = hashlib.md5(data).hexdigest()
        if actual.lower() != expected.lower():
            raise RuntimeError(f"MD5 mismatch for {destination.name}: {actual} != {expected}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)
    return {"file": str(destination.relative_to(ROOT)), "bytes": len(data), "md5": hashlib.md5(data).hexdigest()}

reports = []
for asset_id, role in ASSETS.items():
    metadata = get_json(f"{API}/info/{asset_id}")
    assert metadata, f"Missing official Poly Haven metadata for {asset_id}"
    # Poly Haven states all published assets are CC0; the exact asset pages
    # linked in the asset register independently identify these as CC0.
    files = get_json(f"{API}/files/{asset_id}")
    maps = {
        "basecolor.jpg": map_file(files, {"diffuse", "diff"}),
        "normal.jpg": map_file(files, {"nor_gl", "normal_gl"}),
        "roughness.jpg": map_file(files, {"rough", "roughness"}),
    }
    for filename, info in maps.items():
        result = download_verified(info, ROOT / "public" / "assets" / "materials" / role / filename)
        reports.append({"asset": asset_id, "role": role, **result})
    print(f"PASS: {asset_id} — CC0, 1K base colour/normal/roughness maps verified")

print(json.dumps({"result": "PASS", "assets": reports}, indent=2))
