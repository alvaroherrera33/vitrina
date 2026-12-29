"""Genera data/dex.json (rejilla, formas y juegos) y data/text.json (detalle de la ficha).

Uso: build_data.py <carpeta CSV de PokeAPI> <árbol JSON de PokeAPI/sprites>
"""
import collections
import csv
import json
import pathlib
import sys

from games import GAMES, obtainable

ROOT = pathlib.Path(__file__).resolve().parent.parent
CSV = pathlib.Path(sys.argv[1])
ES, EN = '7', '9'
# Fuera de la Pokédex nacional: no cuentan en los totales. Textos con el formato de text.json: descripción, categoría, altura y peso.
SPECIALS = [{
    'key': 'palidachu', 'name': 'Palidachu', 'types': [13],
    'img': 'https://images.wikidexcdn.net/mwuploads/wikidex/f/f6/latest/20251113144542/Palidachu.png',
    'text': ['Una Pikachu muy pálida, con las orejas caídas y la cola más pequeña de lo habitual.', '', 4, 60],
}, {
    'key': 'maestro-smeargle', 'name': 'Maestro Smeargle', 'types': [1],
    'img': 'https://images.wikidexcdn.net/mwuploads/wikidex/a/af/latest/20251113144917/Maestro_Smeargle.png',
    'text': ['Un Smeargle cubierto de manchas de pintura, con un pincel enorme en la punta de la cola.', '', 12, 580],
}, {
    'key': 'musgorlax', 'name': 'Musgorlax', 'types': [1],
    'img': 'https://images.wikidexcdn.net/mwuploads/wikidex/5/57/latest/20251113145043/Musgorlax.png',
    'text': ['Un Snorlax cubierto de musgo de tanto dormir, con una florecita en la cabeza.', '', 21, 4600],
}]
REGIONS = {'alola': ('Alola', '61_00'), 'galar': ('Galar', '00_31'), 'hisui': ('Hisui', '00_41'), 'paldea': ('Paldea', '00_51')}
CAPS = ['original-cap', 'hoenn-cap', 'sinnoh-cap', 'unova-cap', 'kalos-cap', 'alola-cap', 'partner-cap', 'world-cap']
TEMPORARY = {'castform', 'cherrim', 'darmanitan', 'meloetta', 'aegislash', 'wishiwashi', 'minior', 'eternatus-eternamax', 'mimikyu', 'cramorant', 'eiscue', 'morpeko', 'palafin', 'xerneas', 'zygarde-complete'}
SKIP = {'totem', 'starter', 'cosplay', 'battle-bond', 'power-construct', 'own-tempo', 'build', 'mode', 'spiky-eared', 'unknown', 'meteor'}
SKIP_SPECIES = {'scatterbug', 'spewpa', 'mothim', 'sinistea', 'polteageist', 'poltchageist', 'sinistcha', 'pumpkaboo', 'gourgeist'}
MODEL_KEYS = {
    **{f'pikachu-{cap}': f'{18 + i}_00' for i, cap in enumerate(CAPS)},
    'tauros-paldea-combat-breed': '11_51', 'tauros-paldea-blaze-breed': '12_51', 'tauros-paldea-aqua-breed': '13_51',
    'basculin-white-striped': '13_41', 'basculegion-male': '11_41', 'basculegion-female': '12_41',
    'darmanitan-galar-standard': '11_31', 'darmanitan-galar-zen': '12_31',
    'zygarde-50': '00_00', 'zygarde-10': '12_00', 'zygarde-complete': '15_00',
    'greninja-ash': '13_00', 'floette-eternal': '16_00', 'dialga-origin': '12_00', 'palkia-origin': '12_00', 'hoopa-unbound': '12_00',
    'eternatus-eternamax': '81_00', 'ursaluna-bloodmoon': '11_00', 'groudon-primal': '51_00', 'kyogre-primal': '51_00', 'xerneas-active': '00_00',
    'urshifu-rapid-strike-gmax': '82_00',
}
CREAMS = {'vanilla-cream': 'Crema de Vainilla', 'ruby-cream': 'Crema Rosa', 'matcha-cream': 'Crema de Té', 'mint-cream': 'Crema de Menta',
          'lemon-cream': 'Crema de Limón', 'salted-cream': 'Crema Salada', 'ruby-swirl': 'Mezcla Rosa', 'caramel-swirl': 'Mezcla Caramelo',
          'rainbow-swirl': 'Tres Sabores'}
FORM_NAMES = {
    'basculegion-male': 'Macho', 'basculegion-female': 'Hembra', 'enamorus-incarnate': 'Forma Avatar', 'enamorus-therian': 'Forma Tótem',
    'oinkologne-male': 'Macho', 'oinkologne-female': 'Hembra', 'maushold-family-of-four': 'Familia de Cuatro', 'maushold-family-of-three': 'Familia de Tres',
    'squawkabilly-green-plumage': 'Plumaje Verde', 'squawkabilly-blue-plumage': 'Plumaje Azul', 'squawkabilly-yellow-plumage': 'Plumaje Amarillo',
    'squawkabilly-white-plumage': 'Plumaje Blanco', 'palafin-zero': 'Forma Ingenua', 'palafin-hero': 'Forma Heroica',
    'tatsugiri-curly': 'Forma Curvada', 'tatsugiri-droopy': 'Forma Lánguida', 'tatsugiri-stretchy': 'Forma Estirada',
    'dudunsparce-two-segment': 'Forma Binodular', 'dudunsparce-three-segment': 'Forma Trinodular',
    'gimmighoul-chest': 'Forma Cofre', 'gimmighoul-roaming': 'Forma Andante', 'dialga-origin': 'Forma Origen', 'palkia-origin': 'Forma Origen',
    'basculin-white-striped': 'Forma Raya Blanca', 'darmanitan-galar-zen': 'Modo Daruma de Galar',
    'urshifu-single-strike-gmax': 'Gigamax, Estilo Brusco', 'urshifu-rapid-strike-gmax': 'Gigamax, Estilo Fluido',
    'magearna-original-mega': 'Mega-Magearna, Color Vetusto', 'tatsugiri-curly-mega': 'Mega-Tatsugiri Curvada',
    'tatsugiri-droopy-mega': 'Mega-Tatsugiri Lánguida', 'tatsugiri-stretchy-mega': 'Mega-Tatsugiri Estirada', 'tauros-paldea-combat-breed': 'Paldea, variedad combatiente',
    'tauros-paldea-blaze-breed': 'Paldea, variedad ardiente', 'tauros-paldea-aqua-breed': 'Paldea, variedad acuática',
    **{f'alcremie-{cream}-strawberry-sweet': name for cream, name in CREAMS.items()},
}
FAMILIES = {'arceus', 'silvally', 'unown', 'vivillon', 'furfrou', 'alcremie', 'flabebe', 'floette', 'florges', 'minior'}


def rows(name):
    with open(CSV / f'{name}.csv', newline='') as f:
        return list(csv.DictReader(f))


def spanish(table, key, value, fallback=True):
    out = {}
    for r in rows(table):
        if r['local_language_id'] == ES or (fallback and r['local_language_id'] == EN and r[key] not in out):
            out[r[key]] = r[value]
    return out


paths = {t['path'] for t in json.load(open(sys.argv[2]))['tree']}
species = rows('pokemon_species')
pokemon = {r['id']: r for r in rows('pokemon')}
names = spanish('pokemon_species_names', 'pokemon_species_id', 'name')
genera = spanish('pokemon_species_names', 'pokemon_species_id', 'genus')
form_names = {r['pokemon_form_id']: r['form_name'].replace('Tipo: ', 'Tipo ') for r in rows('pokemon_form_names') if r['local_language_id'] == ES}
types = collections.defaultdict(list)
for r in sorted(rows('pokemon_types'), key=lambda r: int(r['slot'])):
    types[r['pokemon_id']].append(int(r['type_id']))
form_types = collections.defaultdict(list)
for r in sorted(rows('pokemon_form_types'), key=lambda r: int(r['slot'])):
    form_types[r['pokemon_form_id']].append(int(r['type_id']))
manifests = {g: json.load(open(ROOT / f'data/m{g}.json'))['v'] for g in range(1, 10)}


def model(sid, gen, *suffixes):
    return next((s for s in suffixes if s and f'{sid:04}_{s}' in manifests[gen]), None)


def image(*candidates):
    return next((c for c in candidates if f'home/{c}.png' in paths), None)


def region_of(identifier):
    return next((r for r in REGIONS if f'-{r}' in identifier and not identifier.endswith('-cap')), None)


forms_by_species = collections.defaultdict(list)
for f in rows('pokemon_forms'):
    forms_by_species[pokemon[f['pokemon_id']]['species_id']].append(f)

dex, forms, views = [], [], collections.defaultdict(list)
for s in species:
    sid, gen, ident = int(s['id']), int(s['generation_id']), s['identifier']
    everything = sorted(forms_by_species[s['id']], key=lambda f: (int(f['form_order']), int(f['order'])))
    default = next(f for f in everything if f['is_default'] == '1' and pokemon[f['pokemon_id']]['is_default'] == '1')
    plain = [f for f in everything if f['is_mega'] == '0' and 'gmax' not in f['identifier'] and not region_of(f['identifier'])]
    base_model = model(sid, gen, MODEL_KEYS.get(default['identifier']), '00_00', f'{11 + plain.index(default)}_00', '11_00', '00_31', '00_41', '00_51')
    rank = 3 if s['is_mythical'] == '1' else 2 if s['is_legendary'] == '1' else 1 if s['is_baby'] == '1' else 0
    label = FORM_NAMES.get(default['identifier']) or form_names.get(default['id']) if len(plain) > 1 and ident not in SKIP_SPECIES else None
    dex.append([names[s['id']], types[default['pokemon_id']], gen, base_model, rank, label if label and label != names[s['id']] else 0])

    for f in everything:
        fid, form_id = f['identifier'], f['form_identifier']
        if f is default or not form_id or any(form_id.endswith(x) or x in form_id.split('-') for x in SKIP) or ident in SKIP_SPECIES and not region_of(fid):
            continue
        if ident == 'alcremie' and 'gmax' not in fid and not fid.endswith('strawberry-sweet'):
            continue
        pid, region = f['pokemon_id'], region_of(fid)
        female = form_id == 'female'
        img = image(f'{pid}-{form_id}', *([pid] if f['is_default'] == '1' else [])) or (image(f'female/{sid}') if female else None)
        if not img:
            continue
        if 'gmax' in fid:
            name = FORM_NAMES.get(fid) or f"{names[s['id']]} Gigamax"
            key = model(sid, gen, MODEL_KEYS.get(fid), '81_00')
        elif f['is_mega'] == '1':
            tail = form_id.split('-')[-1]
            name = form_names.get(f['id']) or FORM_NAMES.get(fid) or f"Mega-{names[s['id']]}" + (f' {tail.upper()}' if len(tail) == 1 else '')
            key = model(sid, gen, {'y': '52_00'}.get(tail, None if tail == 'z' else '51_00')) if gen < 8 or 'primal' in fid else None
        elif region:
            name = FORM_NAMES.get(fid) or f'Forma de {REGIONS[region][0]}'
            key = model(sid, gen, MODEL_KEYS.get(fid), REGIONS[region][1])
        else:
            name = FORM_NAMES.get(fid) or form_names.get(f['id']) or ('Hembra' if female else form_id)
            key = model(sid, gen, MODEL_KEYS.get(fid), '01_00' if female else f'{11 + plain.index(f)}_00')
        kinds = form_types.get(f['id']) or types[pid]
        if f['is_battle_only'] == '1' or f['is_mega'] == '1' or 'gmax' in fid or fid in TEMPORARY or ident in TEMPORARY and f['is_battle_only'] == '1':
            if all(name != v[0] for v in views[sid]):
                views[sid].append([name, img, key, kinds])
        else:
            group = region or ('female' if female else ident if ident in FAMILIES else 'other')
            forms.append([fid, sid, name, group, img, key, kinds, int(not image(f'shiny/{img}'))])
    if s['has_gender_differences'] == '1' and image(f'female/{sid}') and not any(f['form_identifier'] == 'female' for f in everything):
        forms.append([f'{ident}-female', sid, 'Hembra', 'female', f'female/{sid}', model(sid, gen, '01_00'), types[default['pokemon_id']], 0])

# ---------- Evoluciones ----------
items = spanish('item_names', 'item_id', 'name')
moves = spanish('move_names', 'move_id', 'name')
places = spanish('location_names', 'location_id', 'name')
type_names = spanish('type_names', 'type_id', 'name')
form_ident = {f['id']: f['identifier'] for fs in forms_by_species.values() for f in fs}
TRIGGERS = {
    '4': 'Nv. 20 con un hueco en el equipo y una Poké Ball', '5': 'Dale un dulce y gira sobre ti', '6': 'Torre de las Sombras', '7': 'Torre de las Aguas',
    '8': 'Tres golpes críticos en un combate', '9': 'Pierde 49 PS y pasa bajo el arco de piedra', '13': 'Recibe daño de retroceso sin debilitarse',
    '15': 'Vence a tres Bisharp líderes', '16': 'Reúne 999 monedas de Gimmighoul', '17': '400 caramelos en Pokémon GO',
}


def condition(e):
    trigger, parts = e['evolution_trigger_id'], []
    has = lambda k: e[k] not in ('', '0')
    if trigger in TRIGGERS:
        return TRIGGERS[trigger]
    if has('minimum_level'): parts.append(f"Nv. {e['minimum_level']}")
    elif trigger == '1': parts.append('Sube de nivel')
    if trigger == '2': parts.append('Intercambio')
    if has('trigger_item_id'): parts.append(items[e['trigger_item_id']])
    if has('minimum_happiness'): parts.append('con amistad')
    if has('minimum_affection'): parts.append('con mucho afecto')
    if has('minimum_beauty'): parts.append('con belleza alta')
    if has('held_item_id'): parts.append(f"con {items[e['held_item_id']]}")
    if has('trade_species_id'): parts.append(f"por {names[e['trade_species_id']]}")
    if has('known_move_id'): parts.append(f"sabiendo {moves[e['known_move_id']]}")
    if has('used_move_id'): parts.append(f"usando {moves[e['used_move_id']]}" + (f" {e['minimum_move_count']} veces" if has('minimum_move_count') else ''))
    if has('known_move_type_id'): parts.append(f"con un ataque de tipo {type_names[e['known_move_type_id']]}")
    if has('party_species_id'): parts.append(f"con {names[e['party_species_id']]} en el equipo")
    if has('party_type_id'): parts.append(f"con un tipo {type_names[e['party_type_id']]} en el equipo")
    if has('gender_id'): parts.append({'1': 'hembra', '2': 'macho'}[e['gender_id']])
    if has('time_of_day'): parts.append({'day': 'de día', 'night': 'de noche', 'dusk': 'al atardecer', 'full-moon': 'con luna llena'}.get(e['time_of_day'], ''))
    if has('minimum_steps'): parts.append(f"tras {e['minimum_steps']} pasos contigo")
    if has('needs_overworld_rain'): parts.append('con lluvia')
    if has('turn_upside_down'): parts.append('con la consola del revés')
    if has('needs_multiplayer'): parts.append('en grupo')
    if has('relative_physical_stats') or e['relative_physical_stats'] == '0' and e['evolved_species_id'] in ('106', '107', '237'):
        parts.append({'1': 'con más Ataque que Defensa', '-1': 'con más Defensa que Ataque', '0': 'con Ataque y Defensa iguales'}[e['relative_physical_stats']])
    if has('near_special_rock') or has('location_id'): parts.append('en un lugar especial')
    return ' '.join(p for p in parts if p)


ways = collections.defaultdict(list)
for e in rows('pokemon_evolution'):
    region = region_of(form_ident.get(e['evolved_pokemon_form_id'], '')) or region_of(form_ident.get(e['required_pokemon_form_id'], ''))
    text = condition(e)
    if e['is_default'] == '1' and all(text != t for _, t in ways[e['evolved_species_id']]):
        ways[e['evolved_species_id']].append((region, text))
EVOLUTION_NOTES = {
    678: 'Nv. 25', 745: 'Nv. 25 de día / Nv. 25 de noche / Nv. 25 al atardecer (Ritmo Propio)',
    902: 'Forma Raya Blanca: recibe daño de retroceso sin debilitarse', 916: 'Nv. 18',
}
evolution = {}
for s in species:
    if not s['evolves_from_species_id']:
        continue
    options = ways[s['id']]
    main = [t for r, t in options if not r][:2]
    regional = {r: f'{REGIONS[r][0]}: {t}' for r, t in reversed(options) if r}
    evolution[int(s['id'])] = [int(s['evolves_from_species_id']), ' / '.join(main + list(regional.values())) or 'Evolución especial']
for sid, note in EVOLUTION_NOTES.items():
    evolution[sid][1] = note

# ---------- Textos y medidas ----------
flavor, order = {}, {v['id']: int(v['version_group_id']) for v in rows('versions')}
for r in rows('pokemon_species_flavor_text'):
    if r['language_id'] == ES and (r['species_id'] not in flavor or order[r['version_id']] >= flavor[r['species_id']][0]):
        flavor[r['species_id']] = (order[r['version_id']], ' '.join(r['flavor_text'].replace('\u00ad', '').split()))
stats = collections.defaultdict(list)
for r in sorted(rows('pokemon_stats'), key=lambda r: int(r['stat_id'])):
    stats[r['pokemon_id']].append(int(r['base_stat']))
text = []
variants = {int(''.join(filter(str.isdigit, img))): sid for sid, img in [(f[1], f[4]) for f in forms] + [(int(sid), v[1]) for sid, vs in views.items() for v in vs]}
for s in species:
    p = next(x for x in forms_by_species[s['id']] if pokemon[x['pokemon_id']]['is_default'] == '1')['pokemon_id']
    measures = lambda pid: [int(pokemon[pid]['height']), int(pokemon[pid]['weight']) % 10000]
    own = {pid: measures(str(pid)) for pid, sid in variants.items() if sid == int(s['id']) and str(pid) in pokemon and measures(str(pid)) != measures(p)}
    text.append([flavor[s['id']][1], genera[s['id']], *measures(p), stats[p][:6], *([own] if own else [])])

flagged = lambda flag: [int(s['id']) for s in species if s[flag] == '1']
groups = {
    'Iniciales': [first + i for first in (1, 152, 252, 387, 495, 650, 722, 810, 906) for i in range(9)],
    'Legendarios': flagged('is_legendary'), 'Singulares': flagged('is_mythical'), 'Bebés': flagged('is_baby'),
}

games = obtainable(rows, species, pokemon, forms)
dump = lambda name, data: (ROOT / 'data' / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
dump('dex.json', {'dex': dex, 'forms': forms, 'views': views, 'evo': evolution, 'games': games, 'groups': groups, 'specials': SPECIALS})
dump('text.json', text)
print(len(dex), 'especies,', len(forms), 'formas,', sum(map(len, views.values())), 'vistas,', len(games), 'juegos')
