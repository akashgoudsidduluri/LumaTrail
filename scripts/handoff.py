"""Rebuild the LumaTrail development kit using tracked project files."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from io import BytesIO
import subprocess

root = Path(__file__).resolve().parent.parent
docs = root / 'docs'
kit = docs / 'LumaTrail-Muse-Kit.zip'

def archive(items):
    data = BytesIO()
    with ZipFile(data, 'w') as z:
        for name, content in sorted(items.items()):
            z.writestr(ZipInfo(name), content, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(data) as z:
        assert z.testzip() is None
    return data.getvalue()

tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode().split('\0')
files = {path: (root/path).read_bytes() for path in tracked if path and root/path != kit}
files['README.md'] = files['README.md'].replace(b'(docs/LumaTrail-Muse-Kit.zip)', b'(docs/handoff/START-HERE.md)')
items = {p.name: p.read_bytes() for p in (docs/'handoff').iterdir() if p.is_file()}
for name in ('fixture.html', 'controls.html'):
    items[name] = files['browser/fixtures/pages/'+name]
items['LumaTrail-Muse-Prompt.txt'] = files['docs/LumaTrail-Muse-Prompt.txt']
items['LumaTrail-Source.zip'] = archive(files)
items['SHA256SUMS'] = ''.join(sha256(data).hexdigest()+'  '+name+'\n' for name,data in sorted(items.items())).encode()
kit.write_bytes(archive(items))
print(kit.name, kit.stat().st_size, 'bytes')
