"""Crea vitrina.pack: imágenes, gritos, portadas y modelos 3D optimizados en un solo archivo, para que el móvil no dependa de ninguna web.

El paquete es contenido ajeno para uso personal: no se sube al repositorio.

  python3 tools/pack.py list CARPETA      escribe qué archivos hacen falta de cada repositorio
  python3 tools/pack.py build CARPETA     crea CARPETA/vitrina.pack

CARPETA contiene un clon parcial (--bare --filter=blob:none) por repositorio (glb, unity, cries, sprites), su árbol NOMBRE.tree
(git ls-tree -r -z) y covers/ con las portadas numeradas por orden. Entre los dos pasos se traen los archivos de NOMBRE.need con
git fetch --filter=blob:none --stdin.
"""
import array
import collections
import concurrent.futures
import gzip
import io
import json
import pathlib
import re
import struct
import subprocess
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = pathlib.Path(sys.argv[2]).resolve()
CLIPS = {'w': 'ba10_waitA01', 'r': 'ba02_roar01', 'b': 'ba20_buturi01', 't': 'ba21_tokusyu01', 'l': 'loop01'}
HOME = 'sprites/pokemon/other/home/'
RAW, MESH, CLIP = 0, 1, 2  # sin tratar, malla y animación: pack.js deshace los dos últimos
WORD = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('I', 4)}
SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
BITS = {'POSITION': 16, 'NORMAL': 12, 'TEXCOORD_0': 16, 'TEXCOORD_1': 16, 'WEIGHTS_0': 12}


def trees():
    out = {}
    for name in ('glb', 'unity', 'cries', 'sprites'):
        rows = (WORK / f'{name}.tree').read_bytes().decode().split('\0')
        out[name] = {path: meta.split()[2] for meta, path in (row.split('\t', 1) for row in rows if row)}
    return out


def wanted():
    """{clave: (repositorio, ruta, tipo)}. Las claves son las que calcula packKey en sw.js."""
    data = json.loads((ROOT / 'data/dex.json').read_text())
    manifests = {n: json.loads((ROOT / f'data/m{n}.json').read_text()) for n in range(1, 10)}
    gens = {i: row[2] for i, row in enumerate(data['dex'], 1)}
    models = {f'{i:04d}_{row[3]}': row[2] for i, row in enumerate(data['dex'], 1)}
    models |= {f'{f[1]:04d}_{f[5]}': gens[f[1]] for f in data['forms'] if f[5]}
    models |= {f'{int(i):04d}_{v[2]}': gens[int(i)] for i, views in data['views'].items() for v in views if v[2]}
    images = {str(i) for i in gens} | {str(f[4]) for f in data['forms']} | {str(v[1]) for views in data['views'].values() for v in views}
    out = {}
    for image in images:
        for file in (f'{image}.png', f'shiny/{image}.png'):
            out[file] = ('sprites', HOME + file, 'image')
        number = re.search(r'\d+', image)[0]
        out[f'{number}.ogg'] = ('cries', f'cries/pokemon/latest/{number}.ogg', 'file')
    for key, gen in models.items():
        manifest = manifests[gen]
        info = manifest['v'].get(key)
        if not info:
            continue

        def folder(model):
            bundle, _, inner = manifest['f'][model].partition('/')
            return f'Mitake{bundle}/Assets/sandbox/models/{inner or bundle}/pm{model}/fbx/'
        out[f'pm{key}.glb'] = ('glb', f'Pokemon (Generation {gen})/pm{key}.glb', 'mesh')
        for materials in (info['m'], info.get('r') or {}):
            for value in (v for m in materials.values() for v in (m or {}).values()):
                if isinstance(value, list) and value and isinstance(value[0], str):
                    path = (value[0] if '/' in value[0] else f'{folder(value[0][2:12])}textures/{value[0]}') + '.png'
                    out[path] = ('unity', path, 'texture')
        for code in info.get('a') or '':
            source = info.get('d', key)
            path = f'{folder(source)}ac/pm{source}_{CLIPS[code]}.anim'
            out[path] = ('unity', path, 'clip')
    return out


def make_list():
    tree, need, lost = trees(), collections.defaultdict(set), []
    for key, (repo, path, _) in wanted().items():
        if path in tree[repo]:
            need[repo].add(tree[repo][path])
        else:
            lost.append(path)
    for repo, shas in need.items():
        (WORK / f'{repo}.need').write_text('\n'.join(sorted(shas)) + '\n')
        print(repo, len(shas))
    print('no existen:', len(lost), lost[:8])



def planes(code, values, count, size):
    """Diferencia con el valor anterior de cada componente y bytes agrupados por peso: así gzip encuentra más repeticiones."""
    width = struct.calcsize(code)
    mask = (1 << 8 * width) - 1
    out = []
    for c in range(size):
        column = values[c::size]
        deltas = array.array(code, ((b - a) & mask for a, b in zip([0, *column], column))).tobytes()
        out += [deltas[i::width] for i in range(width)]
    return b''.join(out)


def bundle(head, body):
    text = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode()
    return gzip.compress(struct.pack('<I', len(text)) + text + body, 9, mtime=0)


def pack_mesh(glb):
    length = struct.unpack_from('<I', glb, 12)[0]
    gltf, blob = json.loads(glb[20:20 + length]), glb[28 + length:]
    names = {i: name for m in gltf['meshes'] for p in m['primitives'] for name, i in p['attributes'].items()}
    ranges, body = [], []
    for i, accessor in enumerate(gltf['accessors']):
        view, size, count = gltf['bufferViews'][accessor['bufferView']], SIZE[accessor['type']], accessor['count']
        code, width = WORD[accessor['componentType']]
        assert view.get('byteStride', width * size) == width * size and view.get('buffer', 0) == 0 and 'sparse' not in accessor
        start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        bits = accessor['componentType'] == 5126 and BITS.get(names.get(i))
        if bits:
            values, top = struct.unpack_from(f'<{count * size}f', blob, start), (1 << bits) - 1
            low = [min(values[c::size]) for c in range(size)]
            step = [(max(values[c::size]) - low[c]) / top for c in range(size)]
            values = [round((v - low[n % size]) / step[n % size]) if step[n % size] else 0 for n, v in enumerate(values)]
            ranges.append([low, step])
            code = 'H'
        else:
            values = struct.unpack_from(f'<{count * size}{code}', blob, start)
            ranges.append(None)
        body.append(planes(code, values, count, size))
    return bundle({'gltf': gltf, 'ranges': ranges, 'size': len(blob)}, b''.join(body))


def rounded(value, zeros):
    """float32 con los últimos bits de la mantisa a cero, redondeando."""
    if value in (float('inf'), float('-inf')):
        return value
    bits = struct.unpack('<I', struct.pack('<f', value))[0]
    return struct.unpack('<f', struct.pack('<I', (bits + (1 << zeros - 1)) >> zeros << zeros))[0]


def pack_clip(text, bones):
    """Solo las curvas que lee viewer.js: tiempo, valor y pendientes de los huesos que tiene el modelo."""
    parts = {'time': [], 'value': [], 'inSlope': [], 'outSlope': []}
    tracks = []
    for kind in ('Rotation', 'Euler', 'Position', 'Scale'):
        start = text.find(f'\n  m_{kind}Curves:\n')
        if start < 0:
            continue
        section = text[start:start + 5 + re.search(r'\n  m_\w+:', text[start + 5:]).start()]
        for curve in section.split('\n  - curve:')[1:]:
            path = re.search(r'\n    path: (.*)', curve)
            bone = path[1].split('/')[-1] if path else None
            if bone not in bones:
                continue
            keys = [{name: [float(v.split(': ')[-1].replace('Infinity', 'inf')) for v in re.search(name + r': \{?([^}\n]*)', key)[1].split(', ')]
                     for name in parts} for key in curve.split('- serializedVersion: 3')[1:]]
            still = all(key['value'] == keys[0]['value'] and all(s in (0, float('inf'), float('-inf')) for s in key['inSlope'] + key['outSlope']) for key in keys)
            if still:
                keys = keys[:1]
            tracks.append([kind, bone, len(keys)])
            for name, out in parts.items():
                zeros = {'time': 0, 'value': 8}.get(name, 12)
                for column in zip(*(key[name] for key in keys)):
                    out += [rounded(v, zeros) if zeros else v for v in column]
    data = array.array('f', [v for out in parts.values() for v in out]).tobytes()
    duration = float(re.search(r'm_StopTime: (\S+)', text)[1])
    return bundle({'duration': duration, 'tracks': tracks}, b''.join(data[i::4] for i in range(4)))


def webp(image, method=6, **options):
    out = io.BytesIO()
    image.save(out, 'WEBP', method=method, **options)
    return out.getvalue()


def picture(source, width, quality):
    image = Image.open(io.BytesIO(source)).convert('RGBA')
    if image.width > width:
        image = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    return webp(image, quality=quality)


def texture(source):
    image = Image.open(io.BytesIO(source))
    assert image.mode in ('L', 'LA', 'P', 'RGB', 'RGBA'), image.mode
    image = image.convert('RGBA')
    packed = webp(image, lossless=True, exact=True, quality=100, method=4)
    assert Image.open(io.BytesIO(packed)).convert('RGBA').tobytes() == image.tobytes()
    return min(packed, source, key=len)


def blob(repo, sha, open_repos={}):
    if repo not in open_repos:
        open_repos[repo] = subprocess.Popen(['git', '-C', WORK / repo, 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    git = open_repos[repo]
    git.stdin.write(f'{sha}\n'.encode())
    git.stdin.flush()
    size = int(git.stdout.readline().split()[2])
    return git.stdout.read(size + 1)[:size]


def convert(job):
    keys, repo, sha, kind, model = job
    source = blob(repo, sha) if repo else pathlib.Path(sha).read_bytes()
    if kind == 'image':
        return [([f'{key}@{width}' for key in keys], RAW, picture(source, width, 90)) for width in (210, 512)]
    if kind == 'cover':
        return [(keys, RAW, picture(source, 360, 88))]
    if kind == 'mesh':
        return [(keys, MESH, pack_mesh(source))]
    if kind == 'clip':
        glb = blob('glb', model)
        nodes = json.loads(glb[20:20 + struct.unpack_from('<I', glb, 12)[0]])['nodes']
        return [(keys, CLIP, pack_clip(source.decode(), {n.get('name') for n in nodes}))]
    return [(keys, RAW, texture(source) if kind == 'texture' else source)]


def build():
    tree, jobs = trees(), {}
    for key, (repo, path, kind) in wanted().items():
        if path in tree[repo]:
            sha = tree[repo][path]
            name = re.search(r'pm\d{4}_\d\d_\d\d', path)
            model = kind == 'clip' and next(s for p, s in tree['glb'].items() if p.endswith(f'/{name[0]}.glb'))
            jobs.setdefault((repo, sha, kind, model), []).append(key)
    for i, game in enumerate(json.loads((ROOT / 'data/dex.json').read_text())['games']):
        jobs.setdefault((None, str(WORK / f'covers/{i}'), 'cover', False), []).append(next(v for v in game if isinstance(v, str) and v.startswith('http')))
    files, sizes, seen, offset = {}, collections.Counter(), {}, 0
    with open(WORK / 'body', 'wb') as body, concurrent.futures.ProcessPoolExecutor(12) as pool:
        order = sorted(((keys, *job) for job, keys in jobs.items()), key=lambda job: job[0])
        for job, parts in zip(order, pool.map(convert, order, chunksize=16)):
            for keys, kind, data in parts:
                if data not in seen:
                    seen[data] = offset
                    offset += body.write(data)
                    sizes[job[3]] += len(data)
                for key in keys:
                    files[key] = [seen[data], len(data), kind]
    index = gzip.compress(json.dumps({'size': offset, 'files': files}, separators=(',', ':'), ensure_ascii=False).encode(), 9)
    with open(WORK / 'vitrina.pack', 'wb') as out, open(WORK / 'body', 'rb') as body:
        out.write(b'VITRINA1' + struct.pack('<I', len(index)) + index)
        while chunk := body.read(1 << 24):
            out.write(chunk)
    (WORK / 'body').unlink()
    print(len(files), 'archivos', {k: f'{v / 1e6:.0f} MB' for k, v in sizes.items()}, f'total {(offset + len(index)) / 1e6:.0f} MB')


if __name__ == '__main__':
    {'list': make_list, 'build': build}[sys.argv[1]]()
