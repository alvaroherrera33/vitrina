"""Genera data/catch.json: cómo se captura cada Pokémon en los juegos que hoy se venden.

Uso: python3 tools/catch.py <carpeta PKHeX.Core> <carpeta CSV de PokeAPI>
"""
import collections
import csv
import json
import re
import struct
import sys
from pathlib import Path
from urllib.parse import quote

core, papi = map(Path, sys.argv[1:3])
app = Path(__file__).resolve().parent.parent
dex = json.loads((app / 'data/dex.json').read_text())
keys = {g[0]: {str(s) for s in g[7]} | {dex['forms'][i][0] for i in g[8]} for g in dex['games']}
species_of = {f[0]: str(f[1]) for f in dex['forms']}

METHODS = ['Salvaje', 'Surf', 'Caña vieja', 'Caña buena', 'Supercaña', 'Golpe Roca', 'Árbol de miel', 'Pesca', 'Subsuelo',
           'Aparición masiva', 'Distorsión espacio-temporal', 'Salvaje dimensional', 'Encuentro fijo', 'Errante', 'Incursión Dinamax', 'Aventuras Dinamax',
           'Teraincursión', 'Regalo', 'Huevo de regalo', 'Fósil', 'Premio del casino', 'Intercambio con un personaje',
           'Salvaje en el cielo', 'Regalo con otra partida', 'Encuentro con otra partida']
FOSSILS = {138, 140, 142, 345, 347, 408, 410, 696, 698, 880, 881, 882, 883}
# Eventos ya cerrados: Darkrai y Shaymin de Diamante Brillante y Perla Reluciente.
CLOSED = {('gen8b', 491), ('gen8b', 492)}
# Solo aparecen si la consola tiene partida guardada de otro juego.
SAVES = {('gen8', 25): "Let's Go, Pikachu!", ('gen8', 133): "Let's Go, Eevee!", ('gen8b', 151): "Let's Go, Pikachu! o Let's Go, Eevee!", ('gen8b', 385): 'Espada o Escudo',
         ('gen8a', 492): 'Espada o Escudo', ('gen8a', 491): 'Diamante Brillante o Perla Reluciente'}
UNTRANSLATED = {'Sewer Entrance': 'Alcantarillas'}
# Logos en español de WikiDex. Una expansión sin logo propio usa el del juego base.
LOGOS = {
    'firered': '3/3c/latest/20260301212426/Logo_Pokémon_Rojo_Fuego.png',
    'leafgreen': '1/1e/latest/20260301212508/Logo_Pokémon_Verde_Hoja.png',
    'lets-go-pikachu': "6/61/latest/20180530023936/Logo_Pokémon_Let's_Go_Pikachu_y_Pokémon_Let's_Go_Eevee.png",
    'lets-go-eevee': "6/61/latest/20180530023936/Logo_Pokémon_Let's_Go_Pikachu_y_Pokémon_Let's_Go_Eevee.png",
    'sword': '8/86/latest/20190227154933/Pokémon_Espada_logo.png',
    'shield': '1/17/latest/20190227154953/Pokémon_Escudo_logo.png',
    'brilliant-diamond': '4/45/latest/20210226155034/Pokémon_Diamante_Brillante_logo.png',
    'shining-pearl': '9/9a/latest/20210226153641/Pokémon_Perla_Reluciente_logo.png',
    'legends-arceus': '0/0b/latest/20210226181651/Leyendas_Pokémon_Arceus_logo.png',
    'scarlet': 'a/a6/latest/20220602081633/Pokémon_Escarlata_logo.png',
    'violet': '4/45/latest/20220602081610/Pokémon_Púrpura_logo.png',
    'scarlet-dlc': '3/39/latest/20230902100753/El_tesoro_oculto_del_Área_Cero_logo.png',
    'violet-dlc': '3/39/latest/20230902100753/El_tesoro_oculto_del_Área_Cero_logo.png',
    'legends-za': '4/44/latest/20240227145533/Logo_Leyendas_Pokémon_Z-A.png',
    'legends-za-dlc': '8/86/latest/20250916195259/Megadimensión_logo.png',
}
# Formas cuyo índice en el juego no coincide con el orden de PokeAPI.
FORMS = {(718, 1): 'zygarde-10', (718, 2): 'zygarde-10', (718, 3): '718', (25, 8): 'pikachu-partner-cap', (133, 1): '133'}


def rows(name):
    with open(papi / f'{name}.csv', newline='') as f:
        yield from csv.DictReader(f)


pokemon = {r['id']: int(r['species_id']) for r in rows('pokemon')}
order = collections.defaultdict(list)
for r in rows('pokemon_forms'):
    if not r['form_identifier'].endswith('gmax'):
        order[pokemon[r['pokemon_id']]].append((int(r['form_order']), int(r['id']), r['identifier']))


def key_of(species, form):
    if (species, form) in FORMS: return FORMS[species, form]
    if not form or form >= 30: return str(species)
    ident = sorted(order[species])[form][2] if form < len(order[species]) else None
    return ident if ident in species_of else str(species)


TABLES = {'gen3': 'rsefrlg', 'gen7': 'gg', 'gen8': 'swsh', 'gen8a': 'la', 'gen8b': 'bdsp', 'gen9': 'sv', 'gen9a': 'za'}
REGIONS = {'gen3': 'kanto', 'gen7': 'kanto', 'gen8': 'galar', 'gen8a': 'hisui', 'gen8b': 'sinnoh', 'gen9': 'paldea', 'gen9a': 'kalos'}
names = {}


def place(texts, loc):
    base = loc // 10000 * 10000 if loc >= 30000 else 0
    if (texts, base) not in names:
        path = core / f'Resources/text/locations/{texts}/text_{TABLES[texts]}_{base:05}_es.txt'
        names[texts, base] = path.read_text(encoding='utf-8-sig').splitlines()
    name = names[texts, base][loc - base].strip()
    name = UNTRANSLATED.get(name, name)
    region = REGIONS[texts]
    if texts == 'gen9' and loc >= 132: region = 'arandano' if loc >= 172 else 'noroteo'
    return name and (region, name[:1].upper() + name[1:])


saves = collections.defaultdict(dict)
found = collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(lambda: [100, 0, {}])))
outside = collections.Counter()


def add(games, texts, species, form, method, low, high, locations, pass_only=False):
    if (texts, species) in CLOSED: return
    key = key_of(species, form)
    for game in games:
        options = [f'{game}-pass', f'{game}-dlc'] if pass_only else [game, f'{game}-pass', f'{game}-dlc']
        target = next((g for g in options if key in keys.get(g, ())), None)
        if not target:
            outside[game, key, method] += 1
            continue
        if needed := (texts, species) in SAVES and (texts != 'gen8' or method == 'Regalo'): saves[target][key] = SAVES[texts, species]
        entry = found[target][key][f"{method.split()[0]} con otra partida" if needed else method]
        entry[0], entry[1] = min(entry[0], low), max(entry[1], high)
        entry[2] |= {name: 1 for name in (place(texts, l) for l in locations if l) if name}


def wild(gen, name):
    return (core / f'Resources/legality/wild/Gen{gen}/encounter_{name}.pkl').read_bytes()


def linked(data, width='I'):
    count, = struct.unpack_from('<H', data, 2)
    at = struct.unpack_from(f'<{count + 1}{width}', data, 4)
    return [data[a:b] for a, b in zip(at, at[1:])]


def records(data, size, start=0):
    return (data[i:i + size] for i in range(start, len(data) - size + 1, size))


u16 = lambda b, i=0: b[i] | b[i + 1] << 8
packed = lambda v, mask: (v & mask, v >> 11)

for code, game in (('fr', 'firered'), ('lg', 'leafgreen')):
    for area in linked(wild(3, code)):
        for s in records(area, 10, 4): add([game], 'gen3', u16(s), s[2], METHODS[area[2]], s[4], s[5], [area[0]])

for code, game in (('gp', 'lets-go-pikachu'), ('ge', 'lets-go-eevee')):
    for area in linked(wild(7, code)):
        for s in records(area, 4, 4): add([game], 'gen7', s[0], 0, 'Salvaje en el cielo' if (s[2], s[3]) == (3, 56) else 'Salvaje', s[2], s[3], [area[0]])

GALAR = ['Salvaje'] * 5 + ['Surf'] * 2 + ['Salvaje'] * 4 + ['Surf', 'Pesca']
nests = {int(n): [int(l) for l in ls.split(',')] for n, ls in re.findall(r'^\s+(\d+) => \[([\d, ]+)\]', (core / 'Legality/Encounters/Data/Gen8/Encounters8Nest.cs').read_text().split('GetInaccessibleRank12Nests(byte')[0], re.M)}
for code, game in (('sw', 'sword'), ('sh', 'shield')):
    for name in ('symbol', 'hidden'):
        for area in linked(wild(8, f'{code}_{name}')):
            at, left = 2, area[1]
            while left > 0:
                weather, low, high, count, kind = struct.unpack_from('<H4B', area, at)
                method = 'Pesca' if weather == 1024 else GALAR[kind]
                for i in range(count):
                    add([game], 'gen8', *packed(u16(area, at + 6 + 2 * i), 0x7FF), method, low, high, [area[0]], area[0] >= 164)
                at, left = at + 6 + 2 * count, left - count
    for s in records(wild(8, f'{code}_nest'), 10):
        for loc in nests.get(s[6], ()): add([game], 'gen8', u16(s), s[2], 'Incursión Dinamax', 15 + 10 * s[7], 20 + 10 * s[8], [loc], loc >= 164)
for s in records(wild(8, 'swsh_underground'), 14): add(['sword', 'shield'], 'gen8', u16(s), s[2], 'Aventuras Dinamax', s[3], s[3], [244], True)

for area in linked(wild(8, 'la')):
    at = 1 + area[0] + (area[0] + 1) % 2
    method = ['Salvaje', 'Distorsión espacio-temporal', 'Salvaje', 'Aparición masiva', 'Aparición masiva'][area[at]]
    for s in records(area, 8, at + 2): add(['legends-arceus'], 'gen8a', u16(s), s[2], method, s[4], s[5], area[1:1 + area[0]])

SINNOH = {1: 'Salvaje', 2: 'Surf', 3: 'Caña vieja', 4: 'Caña buena', 5: 'Supercaña', 6: 'Golpe Roca', 8: 'Árbol de miel'}
for code, game in (('bd', 'brilliant-diamond'), ('sp', 'shining-pearl')):
    for name in (code, f'{code}_underground'):
        for area in linked(wild(8, name)):
            for s in records(area, 4, 4):
                add([game], 'gen8b', *packed(u16(s), 0x7FF), 'Subsuelo' if name != code else SINNOH[area[2]], s[2], s[3], [u16(area)])

SV = ['scarlet', 'violet']
for area in linked(wild(9, 'wild_paldea')):
    loc = area[2] or area[0]
    for s in records(area, 8, 4): add(SV, 'gen9', u16(s), s[2], 'Salvaje', s[4], s[5], [loc], loc >= 132)
for s in records(wild(9, 'fixed_paldea'), 20):
    for loc in filter(None, s[16:20]): add(SV, 'gen9', u16(s), s[2], 'Encuentro fijo', s[3], s[3], [loc], loc >= 132)
TERA_LEVEL = [0, 12, 20, 35, 45, 75, 90]
for name, loc in (('paldea', 0), ('kitakami', 132), ('blueberry', 172)):
    for s in records(wild(9, f'gem_{name}'), 24):
        for game, low in zip(SV, struct.unpack_from('<2h', s, 20)):
            if low >= 0: add([game], 'gen9', u16(s), s[2], 'Teraincursión', s[7], s[7], [], bool(loc))

for name, method in (('za', 'Salvaje'), ('hyperspace_za', 'Salvaje dimensional')):
    for area in linked(wild(9, name), 'H'):
        for s in records(area, 8, 4): add(['legends-za'], 'gen9a', u16(s), s[2], method, s[4], s[5], [u16(area)] if name == 'za' else [], name != 'za')

# ---------- Fijos, regalos e intercambios: listas de datos en el código de PKHeX ----------
VERSIONS = {'FR': ['firered'], 'LG': ['leafgreen'], 'FRLG': ['firered', 'leafgreen'], 'GP': ['lets-go-pikachu'], 'GE': ['lets-go-eevee'], 'GG': ['lets-go-pikachu', 'lets-go-eevee'],
            'SW': ['sword'], 'SH': ['shield'], 'SWSH': ['sword', 'shield'], 'BD': ['brilliant-diamond'], 'SP': ['shining-pearl'], 'BDSP': ['brilliant-diamond', 'shining-pearl'],
            'SL': ['scarlet'], 'VL': ['violet'], 'SV': SV, 'LA': ['legends-arceus'], 'ZA': ['legends-za']}
SOURCES = [('Gen3/Encounters3FRLG', 'gen3', None), ('Gen7/Encounters7GG', 'gen7', None), ('Gen8/Encounters8', 'gen8', None),
           ('Gen8/Encounters8a', 'gen8a', 'LA'), ('Gen8/Encounters8b', 'gen8b', None), ('Gen9/Encounters9', 'gen9', None), ('Gen9/Encounters9a', 'gen9a', 'ZA')]
number = re.compile(r'\d+')
for path, texts, fixed in SOURCES:
    section, dlc = '', False
    for line in (core / f'Legality/Encounters/Data/{path}.cs').read_text(encoding='utf-8-sig').splitlines():
        line = line.split('//')[0].strip()
        if line.startswith('#region'): dlc = 'Sudachi' in line or 'Sankaku' in line
        if line.startswith('#endregion'): dlc = False
        if '=' in line and 'static readonly' in line: section = line.split('=')[0].split()[-1]
        if not line.startswith('new(') or 'JPN' in line: continue
        head, _, body = line[4:].partition(')')
        args = [a.strip() for a in head.split(',')]
        prop = {m[1]: m[2] for m in re.finditer(r'(\w+) = ([\w.]+)', body)}
        trade = 'Trade' in section
        version = fixed or next((a for a in args if a in VERSIONS), 'SWSH')
        plain = [int(a) for a in args if number.fullmatch(a)]
        if trade and args[0] == 'TradeNames': plain = plain[1:]
        if 'Species' in prop: species, form, level = int(prop['Species']), int(prop.get('Form', 0)), int(prop.get('Level', 0) or (plain or [1])[0])
        elif fixed: species, form, level = plain[:3]
        elif texts == 'gen8': species, level, form = plain[0], plain[1], int(prop.get('Form', 0))
        else: species, level, form = plain[0], plain[1], int(prop.get('Form', 0))
        gift = 'FixedBall' in prop or section == 'Gifts'
        loc = int(prop['Location']) if prop.get('Location', '').isdigit() else 0
        if trade: method, loc = 'Intercambio con un personaje', 0
        elif 'IsRoaming' in prop: method, loc = 'Errante', 0
        elif 'IsEgg' in prop or 'EggLocation' in prop or (gift and texts == 'gen9' and level == 1): method, loc = 'Huevo de regalo', 0 if loc in (0, 253) else loc
        elif gift and species in FOSSILS: method = 'Fósil'
        elif section in ('StaticFR', 'StaticLG') and gift: method = 'Premio del casino'
        elif gift and not (texts == 'gen8a' and species in (483, 484, 493)): method = 'Regalo'
        else: method = 'Encuentro fijo'
        far = dlc or (texts == 'gen8' and loc >= 164) or (texts == 'gen9' and 132 <= loc)
        add(VERSIONS[version], texts, species, form, method, level, int(prop.get('LevelMax', level)), [loc], far)

# La especie sin datos propios en un juego toma los de sus formas (Growlithe en Arceus solo existe como el de Hisui).
for game, by_key in found.items():
    plain = {species_of[k] for k in by_key if k in species_of} & keys[game] - by_key.keys()
    for key, methods in list(by_key.items()):
        if species_of.get(key) not in plain: continue
        for method, (low, high, listed) in methods.items():
            entry = by_key[species_of[key]][method]
            entry[0], entry[1] = min(entry[0], low), max(entry[1], high)
            entry[2].update(listed)

SCENES = ['ruta4', 'area2', 'luminalia', 'campo', 'bosque', 'pantano', 'montana', 'nieve', 'desierto', 'costa', 'lago', 'cueva', 'volcan', 'ciudad', 'ruinas', 'interior', 'dimension']
# Escena cuando la forma de captura no tiene lugar (intercambios, teraincursiones, errantes…).
DEFAULT_SCENE = {'legends-za': 'luminalia', 'legends-za-dlc': 'dimension'}
scene_of = {(region, name): SCENES.index(scene) for region, by_scene in json.loads((app / 'tools/places.json').read_text()).items()
            for scene, listed in by_scene.items() for name in listed}

places = {}
out = {game: {key: [[METHODS.index(m), *entry[:2], [places.setdefault(n, len(places)) for n in entry[2]]] for m, entry in sorted(methods.items(), key=lambda x: METHODS.index(x[0]))]
              for key, methods in by_key.items()} for game, by_key in found.items()}
if unknown := sorted(places.keys() - scene_of.keys()):
    sys.exit(f'Lugares sin escenario en tools/places.json: {unknown}')


def wikidex_logo(path):
    folder, name = path.rsplit('/', 1)
    path = f'{folder}/{quote(name)}'
    return f'https://images.wikidexcdn.net/mwuploads/wikidex/thumb/{path}/400px-{quote(name)}'


region_of = list(places)
regions, logos = {}, {}
for game, by_key in out.items():
    count = collections.Counter(region_of[i][0] for methods in by_key.values() for m in methods for i in m[3])
    regions[game] = [count.most_common(1)[0][0], SCENES.index(DEFAULT_SCENE.get(game, 'campo'))]
    logos[game] = wikidex_logo(LOGOS.get(game) or LOGOS[game.rsplit('-', 1)[0]])

text = json.dumps({'methods': METHODS, 'scenes': SCENES, 'places': [[name, scene_of[region, name]] + ([region] if region == 'arandano' else []) for region, name in places],
                   'logos': logos, 'regions': regions, 'saves': saves, 'games': out}, ensure_ascii=False, separators=(',', ':'))
(app / 'data/catch.json').write_text(text)
print(len(places), 'lugares,', sum(map(len, out.values())), 'entradas,', len(text) // 1024, 'KB')
if '-v' in sys.argv:
    for (game, key, method), n in sorted(outside.items()): print('fuera', game, key, method, n)
