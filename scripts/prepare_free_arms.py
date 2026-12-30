#!/usr/bin/env python3
"""Fetch and embed the licensed BLACKSITE first-person arms only during CI builds.

The source archive and raw GLB are kept out of the public repository. The GLB is
embedded in the compiled game bundle for in-game use under the creator's licence.
"""
import base64
import contextlib
import hashlib
import importlib.util
import io
import json
import pathlib
import tempfile
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
ENDPOINT = "https://fatbiscuit66.itch.io/blacksite-operators/file/22065512"
ARMS_PATH = "Blacksite-Operators/models_glb/player_arms_firstperson.glb"
LICENSE_PATH = "Blacksite-Operators/LICENSE.txt"
README_PATH = "Blacksite-Operators/README.txt"

def download(url, destination, method="GET"):
    request = urllib.request.Request(
        url,
        data=b"" if method == "POST" else None,
        method=method,
        headers={"User-Agent": "TheFeverProtocolAssetBuild/0.1"}
    )
    with urllib.request.urlopen(request, timeout=180) as response, open(destination, "wb") as output:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)

with tempfile.TemporaryDirectory() as temp_dir:
    temp = pathlib.Path(temp_dir)
    metadata_request = urllib.request.Request(
        ENDPOINT, data=b"", method="POST",
        headers={"User-Agent": "TheFeverProtocolAssetBuild/0.1"}
    )
    with urllib.request.urlopen(metadata_request, timeout=45) as response:
        metadata = json.loads(response.read())
    archive_path = temp / "blacksite-operators.zip"
    download(metadata["url"], archive_path)
    with zipfile.ZipFile(archive_path) as archive:
        assert archive.testzip() is None, "BLACKSITE archive integrity test failed"
        licence = archive.read(LICENSE_PATH).decode("utf-8", "replace")
        readme = archive.read(README_PATH).decode("utf-8", "replace")
        assert "unlimited commercial" in licence.lower()
        assert "without attribution" in licence.lower()
        assert "do NOT resell" in licence or "NOT resell" in licence
        assert "gloved hands posed gripping a rifle" in readme
        assert "origin at the pistol grip" in readme
        arms_bytes = archive.read(ARMS_PATH)

    arms_file = temp / "player_arms_firstperson.glb"
    arms_file.write_bytes(arms_bytes)
    spec = importlib.util.spec_from_file_location("audit_glb", ROOT / "scripts" / "audit_glb.py")
    audit = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(audit)
    with contextlib.redirect_stdout(io.StringIO()):
        report = audit.inspect(str(arms_file))
    assert report["bytes"] == 2546124
    assert report["skins"] == 1 and report["skin_joint_counts"] == [7]
    assert report["animations"] == 0
    assert report["approx_triangles"] == 5420
    assert "GloveDark" in report["material_names"]
    assert "CamoFabric" in report["material_names"]
    assert report["textures"] == 9

    output = ROOT / "src" / "assets" / "blacksite-arms-data.ts"
    encoded = base64.b64encode(arms_bytes).decode("ascii")
    output.write_text(
        "// Generated during CI from the creator's free commercial-use pack.\n"
        "// Do not commit the raw GLB: its licence forbids sharing the raw model file.\n"
        f"export const blacksiteArmsBase64 = '{encoded}';\n",
        encoding="utf-8"
    )
    print(json.dumps({
        "result": "PASS",
        "archive_bytes": archive_path.stat().st_size,
        "embedded_model_bytes": len(arms_bytes),
        "model_sha256": hashlib.sha256(arms_bytes).hexdigest(),
        "triangles": report["approx_triangles"],
        "skin_joints": report["skin_joint_counts"][0],
        "materials": report["material_names"],
        "textures": report["textures"],
        "animations": report["animations"],
        "output_module_bytes": output.stat().st_size
    }, indent=2))
