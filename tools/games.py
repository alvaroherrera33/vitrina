"""Qué se puede conseguir en cada juego de la saga principal."""
import collections

RED, BLUE = {273, 274, 275, 303, 335, 338, 381, 383}, {270, 271, 272, 302, 336, 337, 380, 382}
DIAMOND = {10, 11, 12, 23, 24, 58, 59, 86, 87, 123, 125, 198, 207, 212, 239, 243, 244, 245, 246, 247, 248, 250, 273, 274, 275, 303, 335, 338, 352, 408,
           409, 430, 434, 435, 466, 472, 483}
PEARL = {13, 14, 15, 27, 28, 37, 38, 79, 80, 126, 127, 144, 145, 146, 199, 200, 216, 217, 234, 240, 249, 270, 271, 272, 302, 336, 337, 371, 372, 373, 410,
         411, 429, 431, 432, 467, 484}
SCARLET = {207, 472, 246, 247, 248, 408, 409, 425, 426, 434, 435, 633, 634, 635, 690, 691, 765, 845, 874, 936, 984, 985, 986, 987, 988, 989, 1005, 1007,
           1009, 1020, 1021}
VIOLET = {190, 424, 200, 429, 316, 317, 371, 372, 373, 410, 411, 692, 693, 766, 877, 885, 886, 887, 875, 937, 990, 991, 992, 993, 994, 995, 1006, 1008,
          1010, 1022, 1023}
GEN4_EVENTS = {251, 386, 489, 490, 491, 492, 493}
NO_EGGS = '15'

# id, nombre, generación, consola, colores, versiones con encuentros, dex regional, dex que sustituye a los encuentros, exclusivos del otro, añadidos, juego base
GAMES = [
    ('red', 'Rojo', 1, 'Game Boy', 'e8453c', dict(v=[1])),
    ('blue', 'Azul', 1, 'Game Boy', '3d6fd9', dict(v=[2])),
    ('yellow', 'Amarillo', 1, 'Game Boy', 'f2c11d', dict(v=[3])),
    ('gold', 'Oro', 2, 'Game Boy Color', 'd4a017', dict(v=[4], plus={123, 127, 212})),
    ('silver', 'Plata', 2, 'Game Boy Color', '9aa7b5', dict(v=[5], plus={123, 127, 212})),
    ('crystal', 'Cristal', 2, 'Game Boy Color', '4fb8d8', dict(v=[6], plus={123, 127, 212})),
    ('ruby', 'Rubí', 3, 'Game Boy Advance', 'c62f45', dict(v=[7])),
    ('sapphire', 'Zafiro', 3, 'Game Boy Advance', '2b56b8', dict(v=[8])),
    ('emerald', 'Esmeralda', 3, 'Game Boy Advance', '1f9d61', dict(v=[9])),
    ('firered', 'Rojo Fuego', 3, 'Game Boy Advance', 'f0592b', dict(v=[10])),
    ('leafgreen', 'Verde Hoja', 3, 'Game Boy Advance', '5cb531', dict(v=[11])),
    ('diamond', 'Diamante', 4, 'Nintendo DS', '6f9fd6', dict(v=[12])),
    ('pearl', 'Perla', 4, 'Nintendo DS', 'd79ab5', dict(v=[13])),
    ('platinum', 'Platino', 4, 'Nintendo DS', '8b8fa3', dict(v=[14])),
    ('heartgold', 'Oro HeartGold', 4, 'Nintendo DS', 'dba520', dict(v=[15])),
    ('soulsilver', 'Plata SoulSilver', 4, 'Nintendo DS', 'a3b1c0', dict(v=[16])),
    ('black', 'Negra', 5, 'Nintendo DS', '3b3f4a', dict(v=[17])),
    ('white', 'Blanca', 5, 'Nintendo DS', 'b9c0ca', dict(v=[18])),
    ('black-2', 'Negra 2', 5, 'Nintendo DS', '2c4a63', dict(v=[21])),
    ('white-2', 'Blanca 2', 5, 'Nintendo DS', 'cf9c93', dict(v=[22])),
    ('x', 'X', 6, 'Nintendo 3DS', '2f74c0', dict(v=[23], plus={142})),
    ('y', 'Y', 6, 'Nintendo 3DS', 'd23a4a', dict(v=[24], plus={142})),
    ('omega-ruby', 'Rubí Omega', 6, 'Nintendo 3DS', 'b8232f', dict(v=[25], dex=[15], minus=BLUE | {385})),
    ('alpha-sapphire', 'Zafiro Alfa', 6, 'Nintendo 3DS', '1d4fa3', dict(v=[26], dex=[15], minus=RED | {385})),
    ('sun', 'Sol', 7, 'Nintendo 3DS', 'f08c2a', dict(v=[27])),
    ('moon', 'Luna', 7, 'Nintendo 3DS', '5b62b8', dict(v=[28])),
    ('ultra-sun', 'Ultrasol', 7, 'Nintendo 3DS', 'e2622b', dict(v=[29])),
    ('ultra-moon', 'Ultraluna', 7, 'Nintendo 3DS', '7a4fb5', dict(v=[30])),
    ('lets-go-pikachu', "Let's Go, Pikachu!", 7, 'Nintendo Switch', 'f5cb3a', dict(v=[31], within=[26])),
    ('lets-go-eevee', "Let's Go, Eevee!", 7, 'Nintendo Switch', 'b67a45', dict(v=[32], within=[26])),
    ('sword', 'Espada', 8, 'Nintendo Switch', '22a3dc', dict(v=[33], within=[27])),
    ('sword-pass', 'Espada: Pase de expansión', 8, 'Nintendo Switch', '1c83b8', dict(v=[35, 36], within=[28, 29], of='sword')),
    ('shield', 'Escudo', 8, 'Nintendo Switch', 'd8325f', dict(v=[34], within=[27])),
    ('shield-pass', 'Escudo: Pase de expansión', 8, 'Nintendo Switch', 'a9264b', dict(v=[50, 51], within=[28, 29], of='shield')),
    ('brilliant-diamond', 'Diamante Brillante', 8, 'Nintendo Switch', '4aa3dd', dict(span=493, minus=PEARL | GEN4_EVENTS)),
    ('shining-pearl', 'Perla Reluciente', 8, 'Nintendo Switch', 'dd86ad', dict(span=493, minus=DIAMOND | GEN4_EVENTS)),
    ('legends-arceus', 'Leyendas: Arceus', 8, 'Nintendo Switch', '5a7d9a', dict(dex=[30])),
    ('scarlet', 'Escarlata', 9, 'Nintendo Switch', 'e0402f', dict(dex=[31], minus=VIOLET)),
    ('scarlet-dlc', 'Escarlata: El tesoro oculto del Área Cero', 9, 'Nintendo Switch', 'b52f22', dict(dex=[32, 33], minus=VIOLET, of='scarlet')),
    ('violet', 'Púrpura', 9, 'Nintendo Switch', '8a3fa8', dict(dex=[31], minus=SCARLET)),
    ('violet-dlc', 'Púrpura: El tesoro oculto del Área Cero', 9, 'Nintendo Switch', '6b2f86', dict(dex=[32, 33], minus=SCARLET, of='violet')),
    ('legends-za', 'Leyendas: Z-A', 9, 'Nintendo Switch', '2fa866', dict(dex=[34])),
    ('legends-za-dlc', 'Leyendas: Z-A - Megadimensión', 9, 'Nintendo Switch', '6a55c9', dict(dex=[35], of='legends-za')),
]
MASCOTS = dict(zip([g[0] for g in GAMES], [
    6, 9, 25, 250, 249, 245, 383, 382, 384, 6, 3, 483, 484, '10007', 250, 249, 643, 644, '10022', '10023', 716, 717, '10078', '10077', 791, 792,
    '10155', '10156', 25, 133, 888, 891, 889, 898, 483, 484, 493, 1007, 1017, 1008, 1024, 718, 491]))
NO_BREEDING = {'lets-go-pikachu', 'lets-go-eevee'}
REGIONAL_HOME = {
    'alola': {'sun', 'moon', 'ultra-sun', 'ultra-moon', 'lets-go-pikachu', 'lets-go-eevee'},
    'galar': {'sword', 'shield', 'sword-pass', 'shield-pass'}, 'hisui': {'legends-arceus'}, 'paldea': {'scarlet', 'violet'},
}
SCARLET_ALOLA, VIOLET_ALOLA = {37, 38}, {27, 28}
BLUEBERRY_ALOLA = {50, 51, 74, 75, 76, 88, 89, 103}
VERSION_FORMS = {'tauros-paldea-blaze-breed': {'scarlet'}, 'tauros-paldea-aqua-breed': {'violet'}, 'basculin-white-striped': {'legends-arceus'},
                 'floette-eternal': {'legends-za'}, 'dialga-origin': {'legends-arceus'}, 'palkia-origin': {'legends-arceus'}}


def obtainable(rows, species, pokemon, forms):
    generation = {int(s['id']): int(s['generation_id']) for s in species}
    parent = {int(s['id']): int(s['evolves_from_species_id']) for s in species if s['evolves_from_species_id']}
    sterile = {int(s['id']) for s in species if s['is_legendary'] == '1' or s['is_mythical'] == '1'}
    sterile |= {int(r['species_id']) for r in rows('pokemon_egg_groups') if r['egg_group_id'] == NO_EGGS} - set(parent.values()) - {172, 173, 174, 175}
    dex, wild, wild_pokemon = collections.defaultdict(set), collections.defaultdict(set), collections.defaultdict(set)
    for r in rows('pokemon_dex_numbers'):
        dex[int(r['pokedex_id'])].add(int(r['species_id']))
    for r in rows('encounters'):
        wild[int(r['version_id'])].add(int(pokemon[r['pokemon_id']]['species_id']))
        wild_pokemon[int(r['version_id'])].add(pokemon[r['pokemon_id']]['identifier'])
    introduced = {f['identifier']: int(f['introduced_in_version_group_id']) for f in rows('pokemon_forms')}
    group_generation = {int(r['id']): int(r['generation_id']) for r in rows('version_groups')}

    def expand(found, gen, breeding, limit):
        while True:
            more = {c for c, p in parent.items() if p in found and generation[c] <= gen}
            if breeding:
                more |= {p for c, p in parent.items() if c in found and c not in sterile and p not in sterile and generation[p] <= gen}
            if limit: more &= limit
            if more <= found: return found
            found |= more

    out = []
    for gid, name, gen, console, color, rule in GAMES:
        union = lambda ids: set().union(*(dex[i] for i in ids))
        limit = union(rule['within']) if 'within' in rule else None
        found = set().union(*(wild[v] for v in rule.get('v', []))) | rule.get('plus', set())
        if limit and 'of' not in rule: found &= limit
        if found: found = expand(found, gen, gen > 1 and gid not in NO_BREEDING, limit)
        found |= union(rule.get('dex', [])) | set(range(1, rule.get('span', 0) + 1))
        found -= rule.get('minus', set())
        seen = set().union(*(wild_pokemon[v] for v in rule.get('v', [])))

        def has_form(fid, sid, group):
            if fid in VERSION_FORMS: return gid in VERSION_FORMS[fid]
            if fid.endswith('-cap'): return False
            if group in REGIONAL_HOME:
                if gid == 'scarlet-dlc' and group == 'alola': return sid in SCARLET_ALOLA | BLUEBERRY_ALOLA
                if gid == 'violet-dlc' and group == 'alola': return sid in VIOLET_ALOLA | BLUEBERRY_ALOLA
                return sid in found and (gid in REGIONAL_HOME[group] or fid in seen)
            if group == 'female': return gen >= 4 and sid in found
            return sid in found and fid in introduced and group_generation[introduced[fid]] <= gen

        out.append([gid, name, gen, console, color, rule.get('of', 0), str(MASCOTS[gid]), sorted(found), [i for i, f in enumerate(forms) if has_form(f[0], f[1], f[3])]])
    return out
