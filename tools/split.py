"""Parte vitrina.pack en trozos para el repositorio privado de datos, del que los baja download.js.

  python3 tools/split.py vitrina.pack CARPETA

CARPETA queda con 000.bin, 001.bin… e index.json (tamaño total, tamaño de trozo y SHA-256 de cada uno).
"""
import hashlib
import json
import pathlib
import sys

PART = 9_500_000  # el navegador con el que se suben admite 10 MB por archivo
source, folder = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
folder.mkdir(parents=True, exist_ok=True)
hashes = []
with source.open('rb') as pack:
    while data := pack.read(PART):
        (folder / f'{len(hashes):03}.bin').write_bytes(data)
        hashes.append(hashlib.sha256(data).hexdigest())
(folder / 'index.json').write_text(json.dumps({'size': source.stat().st_size, 'part': PART, 'hashes': hashes}))
print(len(hashes), 'trozos')
