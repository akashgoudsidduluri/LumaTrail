"""Check and package previously built Chrome MV3 extensions. Run from any directory."""
from pathlib import Path
import hashlib
import json
import zipfile

root = Path(__file__).resolve().parent.parent
out = root / "artifacts"
out.mkdir(exist_ok=True)
for name, path in [("Chrome", "dist"), ("Reader", ".output/reader")]:
    base = root / "browser" / path
    files = {f.relative_to(base).as_posix(): f for f in base.rglob("*") if f.is_file()}
    assert {"LICENSE.txt", "NOTICE.txt", "PRIVACY.txt", "reader.html", "manifest.json"} <= files.keys()
    manifest = json.loads(files["manifest.json"].read_text())
    assert manifest["manifest_version"] == 3
    if name == "Reader":
        assert set(manifest["permissions"]) == {"activeTab", "scripting"}
        assert not {"host_permissions", "background", "content_scripts", "optional_permissions"} & manifest.keys()
        assert "connect-src 'none'" in manifest["content_security_policy"]["extension_pages"]
        assert manifest["action"]["default_popup"] == "reader.html"
        assert "_locales" not in {k.split("/")[0] for k in files}
    else:
        assert manifest["background"]["service_worker"] in files
        assert "sidepanel.html" in files and "welcome.html" in files
        assert json.loads(files["_locales/en/messages.json"].read_text())["extName"]["message"] == "LumaTrail"
    archive = out / ("LumaTrail-" + name + ".zip")
    with zipfile.ZipFile(archive, "w") as z:
        for key, f in sorted(files.items()):
            assert not key.endswith(".map") and "testpanel" not in key and not f.is_symlink(), key
            data = f.read_bytes()
            if key.endswith((".js", ".html", ".json")):
                for forbidden in (b"localhost:8787", b"manual-consent", b"allow-local-trial", b"lumatrail-discovery", b"public-goal", b"127.0.0.1:18236", b"setUninstallURL", b"posthog.com", b"__llm/", b"open-test-panel"):
                    assert forbidden not in data, (key, forbidden)
            z.writestr(zipfile.ZipInfo(key), data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert json.loads(z.read("manifest.json")) == manifest
    print(hashlib.sha256(archive.read_bytes()).hexdigest(), archive.name)
