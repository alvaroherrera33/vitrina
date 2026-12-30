"""Pone en sw.js la versión que corresponde al contenido publicado. Ejecutar antes de subir."""
import hashlib
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
sw = ROOT / 'sw.js'
source = re.sub(r"VERSION = '\w*'", "VERSION = ''", sw.read_text())
digest = hashlib.sha256(source.encode())
for pattern in ('index.html', '*.css', 'app.js', 'viewer.js', 'catch.js', 'scene.js', 'kit.js', 'places*.js', 'img/lugares/*', 'pack.js', 'download.js', 'manifest.webmanifest', 'vendor/*', 'data/*', 'fonts/*', 'icons/*'):
    for path in sorted(ROOT.glob(pattern)):
        digest.update(path.read_bytes())
version = digest.hexdigest()[:10]
sw.write_text(source.replace("VERSION = ''", f"VERSION = '{version}'"))
print(version)
