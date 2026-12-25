"""Genera data/m{1..9}.json: qué material, textura y animación lleva cada modelo 3D.

Uso: python3 build_models.py CLON_UNITY RUTAS_UNITY.txt CLON_GLTF TEXTURAS
Los clones son parciales (.mat, .png.meta y .gltf); no hace falta bajar ningún modelo. TEXTURAS es el clon --bare que usa pack.py.
"""
import collections, functools, glob, io, json, os, re, subprocess, sys

from PIL import Image

UNITY, PATHS, GLTF, IMAGES = sys.argv[1:5]
OUT = os.path.join(os.path.dirname(__file__), '..', 'data')
ACTIONS = {'w': 'ba10_waitA01', 'r': 'ba02_roar01', 'b': 'ba20_buturi01', 't': 'ba21_tokusyu01', 'l': 'loop01'}
TEXTURES = {'_Col0Tex': 'c', '_L1Col0Tex': 'l', '_EmissionMaskTex': 'm', '_SphereMapTex': 's', '_EmissionColorTex': 'e',
            '_Blend0Tex': 'f0', '_Blend1Tex': 'f1', '_LerpTex': 'fl', '_Mask0Tex': 'k0', '_Mask1Tex': 'k1'}
FLOATS = {'_ColorBaseU': ('bu', 0), '_ColorBaseV': ('bv', 0), '_Layer1BaseU': ('lu', 0), '_Layer1BaseV': ('lv', 0),
          '_ColorMapUvIndex': ('ci', 0), '_Layer1UvIndex': ('li', 0), '_CullMode': ('cu', 2), '_BlendMode': ('bm', 0),
          '_ConstantAlpha': ('al', 1), '_ConstantColorValue': ('kv', 1), '_DiscardValue': ('dv', .5),
          '_Layer1OverLerpValue': ('ol', 1), '_LayerCalcMulti': ('mu', 0), '_L1AddColor0Val': ('av', 0),
          '_SpecularPower': ('sp', 6), '_SpecularScale': ('ss', .25), '_SphereMapColorVal': ('sv', 1),
          '_EmissionMaskVal': ('ev', 1), '_ZWrite': ('zw', 1), '_EmissionColorValue': ('ec', 0),
          '_Blend0UVScaleU': ('f0u', 1), '_Blend0UVScaleV': ('f0v', 1), '_Blend1UVScaleU': ('f1u', 1), '_Blend1UVScaleV': ('f1v', 1),
          '_Mask0UVScaleV': ('k0v', 1), '_Mask1UVScaleV': ('k1v', 1)}
WHITE = (255, 255, 255)
COLORS = {'_ConstantColor0': ('k', WHITE), '_ConstantColorSd0': ('sd', (204, 204, 204)), '_ConstantColor': ('kc', WHITE),
          '_L1ConstantColor0': ('lk', WHITE), '_L1ConstantColorSd0': ('ls', WHITE), '_L1AddColor0': ('la', WHITE),
          '_SpecularColor': ('sc', WHITE), '_SphereMapColor': ('spc', WHITE), '_EmissionColor': ('ek', (0, 0, 0)),
          '_BaseColor': ('fb', WHITE), '_LayerColor': ('fc', WHITE)}
KEYWORDS = {'USE_LAYER1': 'L', 'SWITCH_PRIORITY': 'P', 'USE_EMISSION_MASK_TEX': 'E', 'USE_SPECULAR_MASK_TEX': 'S',
            'USE_SPHEREMASK_TEX': 'B', 'USE_RIM_MASK_TEX': 'R', 'MASK_CALC_MODE_ADD': '+',
            'MASK_CALC_MODE_MULTIPLY': '*', 'MASK_FIRST_UV_ONE': '1', 'MASK_SECOND_UV_ONE': '2', 'USE_EMISSION_COLOR_TEX': 'C',
            'SWITCH_EMISSION_MASK_TEX_UV': 'U'}


def num(x):
    x = round(float(x), 3)
    return int(x) if x == int(x) else x


def texture_name(path):
    path = path[:-4]
    model = os.path.basename(path)[:12]
    return os.path.basename(path) if f'/{model}/fbx/textures/' in path else path


def read_textures():
    out = {}
    for meta in glob.glob(f'{UNITY}/*/Assets/**/*.png.meta', recursive=True):
        s = open(meta).read()
        wrap = re.search(r'wrapU: (\d)', s)[1] + re.search(r'wrapV: (\d)', s)[1]
        out[re.search(r'guid: (\w+)', s)[1]] = (texture_name(os.path.relpath(meta[:-5], UNITY)), wrap)
    return out


def open_texture(path):
    png = subprocess.run(['git', '-C', IMAGES, 'cat-file', 'blob', f'FETCH_HEAD:{path}.png'], capture_output=True, env={**os.environ, 'GIT_NO_LAZY_FETCH': '1'}).stdout
    if not png:
        print('sin textura', path)
        return Image.new('RGBA', (1, 1))
    return Image.open(io.BytesIO(png)).convert('RGBA')


@functools.cache
def is_opaque(path):
    return open_texture(path).getchannel('A').getextrema()[0] == 255


@functools.cache
def is_bright(path):
    """Un reflejo sin zonas oscuras no se suma al color (lo quemaría a blanco): lo sustituye."""
    ball = open_texture(path).convert('L').resize((64, 64)).crop((11, 11, 53, 53))
    levels = sorted(ball.get_flattened_data())
    return levels[len(levels) // 10] >= 120


def read_material(path, textures):
    s = open(path).read()
    m = {}
    for slot, guid, *st in re.findall(
            r'      (_\w+):\n        m_Texture: \{fileID: \d+(?:, guid: (\w+))?.*\}\n'
            r'        m_Scale: \{x: (\S+), y: (\S+)\}\n        m_Offset: \{x: (\S+), y: (\S+)\}', s):
        if slot in TEXTURES and guid in textures:
            name, wrap = textures[guid]
            m[TEXTURES[slot]] = [name, wrap, *map(num, st)]
            while m[TEXTURES[slot]][-1] == 0 and len(m[TEXTURES[slot]]) > 4:
                m[TEXTURES[slot]].pop()
    for k, v in re.findall(r'^      (_\w+): (-?[\d.eE-]+)$', s, re.M):
        if k in FLOATS and num(v) != FLOATS[k][1]:
            m[FLOATS[k][0]] = num(v)
    for k, r, g, b in re.findall(r'^      (_\w+): \{r: (\S+), g: (\S+), b: (\S+), a: \S+\}', s, re.M):
        rgb = tuple(round(float(x) * 255) for x in (r, g, b))
        if k in COLORS and rgb != COLORS[k][1]:
            m[COLORS[k][0]] = '%02x%02x%02x' % rgb if max(rgb) < 256 else [num(x) for x in (r, g, b)]
    flags = ''.join(KEYWORDS[k] for k in re.findall(r'^  - (\w+)', s.split('m_LightmapFlags')[0], re.M) if k in KEYWORDS)
    if 'SWITCH_BASECOLOR_ADD_SPECULAR' not in s:
        flags += 'W'
    if '- AS_FIRE' in s:
        m['sd'] = 'ffffff'
    if '_BillboardScale' in s:
        flags += 'V'
    if flags:
        m['x'] = flags
    return m


def main():
    textures = read_textures()
    materials = {os.path.basename(f)[:-4]: read_material(f, textures) for f in glob.glob(f'{UNITY}/*/Assets/Material/*.mat')}
    paths = open(PATHS).read().split('\n')
    bundle, clips = {}, collections.defaultdict(str)
    for p in paths:
        hit = re.match(r'Mitake(\w+)/Assets/sandbox/models/(\w+)/(pm\d{4}_\d\d_\d\d)/fbx/(?:textures|ac)/(.+)$', p)
        if hit:
            _, inner, model, file = hit.groups()
            bundle[model] = hit[1] if inner == hit[1] else f'{hit[1]}/{inner}'
            for key, clip in ACTIONS.items():
                if file == f'{model}_{clip}.anim':
                    clips[model] += key

    places = {k: 'Mitake{0}/Assets/sandbox/models/{1}/{2}/fbx/textures'.format(v.split('/')[0], v.split('/')[-1], k) for k, v in bundle.items()}
    locate = lambda name: name if '/' in name else f'{places[name[:12]]}/{name}'
    for m in materials.values():
        # Una base opaca taparía siempre la capa: en ese caso la capa va encima.
        if 'L' in m.get('x', '') and 'P' not in m['x'] and 'l' in m and 'c' in m and is_opaque(locate(m['c'][0])):
            m['x'] += 'P'
        if 's' in m and is_bright(locate(m['s'][0])):
            m['x'] = m.get('x', '') + 'M'

    gens = collections.defaultdict(dict)
    for f in sorted(glob.glob(f'{GLTF}/Pokemon*/*.gltf')):
        name = os.path.basename(f)[:-5]
        model, rare = name[:12], name.endswith('_rare')
        gen = int(re.search(r'Generation (\d)', f)[1])
        used = {}
        for m in json.load(open(f))['materials']:
            used[m['name'].removesuffix('_rare').removeprefix(model + '-')] = materials[m['name']]
        entry = gens[gen].setdefault(model[2:], {'m': {}})
        if not rare:
            entry['m'] = used
            if clips[model]:
                entry['a'] = clips[model]
            continue
        entry['r'] = {}
        for k, m in used.items():
            base = entry['m'].get(k, {})
            diff = {p: v for p, v in m.items() if base.get(p) != v} | {p: None for p in base if p not in m}
            if diff:
                entry['r'][k] = diff
    # Las formas sin animación propia comparten esqueleto con la forma anterior que sí la tiene.
    for models in gens.values():
        animated = [k for k, v in models.items() if 'w' in v.get('a', '')]
        for k, v in models.items():
            source = max((a for a in animated if a[:4] == k[:4] and a[7:] == k[7:] and a < k), default=None)
            if source and 'a' not in v:
                v['a'], v['d'] = models[source]['a'], source
    # Fotogramas en los que el cuerpo cambia de postura de golpe; el visor los suaviza.
    cuts = json.load(open(os.path.join(os.path.dirname(__file__), 'cuts.json')))
    for models in gens.values():
        for k, v in models.items():
            if v.get('d', k) in cuts:
                v['j'] = cuts[v.get('d', k)]
    folders = {k: v for k, v in bundle.items()}
    for gen, models in gens.items():
        text = json.dumps(models)
        need = {i for i in set(re.findall(r'pm\d{4}_\d\d_\d\d', text)) | {'pm' + k for k in models} if i in folders}
        json.dump({'f': {k[2:]: folders[k] for k in sorted(need)}, 'v': models},
                  open(f'{OUT}/m{gen}.json', 'w'), separators=(',', ':'))
        print(gen, len(models), sum('r' in v for v in models.values()), sum('a' in v for v in models.values()))


main()
