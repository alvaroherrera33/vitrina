"""Genera data/facts.json: de una a tres curiosidades por Pokémon.

Uso: facts.py <carpeta CSV de PokeAPI>
Las comparaciones se calculan aquí; las frases de facts.json resumen las descripciones de la Pokédex.
"""
import collections
import csv
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CSV = pathlib.Path(sys.argv[1])
ES = '7'
rows = lambda name: csv.DictReader((CSV / f'{name}.csv').open())
names = lambda name, key: {r[key]: r['name'] for r in rows(name) if r['local_language_id'] == ES}

species = {int(r['id']): r for r in rows('pokemon_species')}
pokemon = {r['id']: r for r in rows('pokemon')}
base = {int(p['species_id']): p for p in pokemon.values() if p['is_default'] == '1'}
name = {i: entry[0] for i, entry in enumerate(json.loads((ROOT / 'data/dex.json').read_text())['dex'], 1)}
type_names, ability_names, move_names = names('type_names', 'type_id'), names('ability_names', 'ability_id'), names('move_names', 'move_id')
STATS = {'1': 'PS', '2': 'Ataque', '3': 'Defensa', '4': 'Ataque Especial', '5': 'Defensa Especial', '6': 'Velocidad'}
family = {i: s['evolution_chain_id'] for i, s in species.items()}
families = collections.defaultdict(set)
for i, chain in family.items():
    families[chain].add(i)

types, stats = collections.defaultdict(list), collections.defaultdict(dict)
for r in sorted(rows('pokemon_types'), key=lambda r: int(r['slot'])):
    types[r['pokemon_id']].append(r['type_id'])
for r in rows('pokemon_stats'):
    if r['stat_id'] in STATS:
        stats[r['pokemon_id']][r['stat_id']] = int(r['base_stat'])

found = collections.defaultdict(list)  # número: [(interés, tema, frase)]
add = lambda i, score, topic, text: found[i].append((score, topic, text))
number = lambda n: f'{n:g}'.replace('.', ',')
species_of = lambda pid: int(pokemon[pid]['species_id'])


def exclusive(holders, score, topic, alone, shared):
    """Frase para lo que solo tiene una especie, o solo varias de una misma familia."""
    if len(holders) == 1:
        add(*holders, score, topic, alone)
    elif len({family[i] for i in holders}) == 1:
        for i in holders:
            add(i, score - 15, topic, shared)


combos = collections.defaultdict(set)
for pid, ts in types.items():
    if len(ts) == 2:
        combos[frozenset(ts)].add(species_of(pid))
for combo, holders in combos.items():
    if all(set(types[base[i]['id']]) == combo for i in holders):
        a, b = [type_names[t] for t in types[base[min(holders)]['id']]]
        exclusive(holders, 90, 'tipo', f'Es el único que combina los tipos {a} y {b}.', f'Solo su familia combina los tipos {a} y {b}.')

for table, key, labels, score, alone, shared in (
        ('pokemon_abilities', 'ability_id', ability_names, 72, 'Es el único con la habilidad {}.', 'Solo su familia tiene la habilidad {}.'),
        ('pokemon_moves', 'move_id', move_names, 70, 'Es el único que aprende {}.', 'Solo su familia aprende {}.')):
    holders, usual = collections.defaultdict(set), collections.defaultdict(set)
    for r in rows(table):
        holders[r[key]].add(species_of(r['pokemon_id']))
        if pokemon[r['pokemon_id']]['is_default'] == '1':
            usual[r[key]].add(species_of(r['pokemon_id']))
    for thing, who in holders.items():
        if thing in labels and who == usual[thing]:
            exclusive(who, score, key, alone.format(labels[thing]), shared.format(labels[thing]))


def records(value, topic, most, least, everywhere=True):
    """Récords absolutos, por tipo y por generación; los empates no cuentan."""
    groups = [(100, '', list(base))]
    groups += [(80, f' de tipo {type_names[t]}', [i for i in base if t in types[base[i]['id']]]) for t in type_names if int(t) < 19]
    groups += [(60, f' de la {g}.ª generación', [i for i in base if species[i]['generation_id'] == str(g)]) for g in range(1, 10)]
    for score, where, members in groups:
        for phrase, reverse in ((most, True), (least, False)):
            if not phrase or where and not (reverse or everywhere):
                continue
            ranked = sorted((i for i in members if value(i)), key=value, reverse=reverse)
            if value(ranked[0]) != value(ranked[1]):
                add(ranked[0], score - (0 if reverse else 4), topic, phrase.format(where, number(value(ranked[0]))))
            elif not where and value(ranked[1]) != value(ranked[2]):
                for a, b in (ranked[:2], ranked[1::-1]):
                    add(a, score - 5, topic, phrase.format(where, number(value(a)))[:-1] + f', empatado con {name[b]}.')


records(lambda i: int(base[i]['weight']) % 10000 / 10, 'peso', 'Es el más pesado{}: {} kg.', 'Es el más ligero{}: {} kg.')
records(lambda i: int(base[i]['height']) / 10, 'altura', 'Es el más alto{}: {} m.', 'Es el más bajo{}: {} m.')
for stat, label in STATS.items():
    article = 'los' if label == 'PS' else 'la' if label.startswith(('Defensa', 'Velocidad')) else 'el'
    end = 'más altos' if label == 'PS' else 'más alta' if article == 'la' else 'más alto'
    records(lambda i: stats[base[i]['id']][stat], 'stat', f'Tiene {article} {label} {end}{{}}: {{}}.', f'Tiene {article} {label} {end.replace("alt", "baj")}{{}}: {{}}.', everywhere=False)
records(lambda i: sum(stats[base[i]['id']].values()), 'total', 'Su suma de estadísticas base es la más alta{}: {}.', None)

REGIONAL = {862, 863, 864, 865, 866, 867, 902, 903, 904, 980}  # evolucionan solo desde una forma regional
chain = {i: int(s['evolves_from_species_id']) for i, s in species.items() if s['evolves_from_species_id']}
for i, before in chain.items():
    gen, old = int(species[i]['generation_id']), int(species[before]['generation_id'])
    if i in REGIONAL:
        add(before, 62, 'gen', f'Solo su forma {"de raya blanca" if i == 902 else "regional"} evoluciona a {name[i]}, que llegó en la {gen}.ª generación.')
        continue
    if gen > old:
        add(before, 58 + 4 * (gen - old), 'gen', f'{name[i]}, su evolución, tardó hasta la {gen}.ª generación en existir.')
    elif gen < old:
        add(i, 66, 'gen', f'Existió antes que {name[before]}, su preevolución, que llegó en la {old}.ª generación.')
    light, heavy = (int(base[x]['weight']) % 10000 / 10 for x in (i, before))
    if 0 < light < heavy * .9:
        add(before, 64, 'peso', f'Adelgaza al evolucionar a {name[i]}: de {number(heavy)} a {number(light)} kg.')
for i, s in species.items():
    values = set(stats[base[i]['id']].values())
    if len(values) == 1:
        add(i, 85, 'stat', f'Sus seis estadísticas base son iguales: {values.pop()}.')
    if s['gender_rate'] == '8':
        add(i, 57, 'sexo', 'Todos son hembras.')
    if s['gender_rate'] == '0':
        add(i, 57, 'sexo', 'Todos son machos.')
    if s['gender_rate'] == '7':
        add(i, 60, 'sexo', 'Solo uno de cada ocho es macho.')

lore = {int(i): text for i, text in json.loads((ROOT / 'tools/facts.json').read_text()).items()}
facts = []
for i in sorted(species):
    chosen = {}
    for score, topic, text in sorted(found[i], reverse=True):
        if score >= 55 and len(chosen) < 2:
            chosen.setdefault(topic, text)
    facts.append([*filter(None, [lore.get(i)]), *chosen.values()])
(ROOT / 'data/facts.json').write_text(json.dumps(facts, ensure_ascii=False, separators=(',', ':')))
print(len(facts), 'Pokémon;', sum(map(len, facts)), 'curiosidades;', sum(not f for f in facts), 'sin ninguna;', sum(i not in lore for i in species), 'sin frase')
