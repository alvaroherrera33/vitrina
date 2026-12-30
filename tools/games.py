"""Qué se puede conseguir en cada juego de la saga principal."""
import collections
from urllib.parse import quote

RED, BLUE = {273, 274, 275, 303, 335, 338, 381, 383}, {270, 271, 272, 302, 336, 337, 380, 382}
DIAMOND = {10, 11, 12, 23, 24, 58, 59, 86, 87, 123, 125, 198, 207, 212, 239, 243, 244, 245, 246, 247, 248, 250, 273, 274, 275, 303, 335, 338, 352, 408,
           409, 430, 434, 435, 466, 472, 483}
PEARL = {13, 14, 15, 27, 28, 37, 38, 79, 80, 126, 127, 144, 145, 146, 199, 200, 216, 217, 234, 240, 249, 270, 271, 272, 302, 336, 337, 371, 372, 373, 410,
         411, 429, 431, 432, 467, 484}
SCARLET = {207, 472, 246, 247, 248, 408, 409, 425, 426, 434, 435, 633, 634, 635, 690, 691, 765, 845, 874, 936, 984, 985, 986, 987, 988, 989, 1005, 1007,
           1009, 1020, 1021}
VIOLET = {190, 424, 200, 429, 316, 317, 371, 372, 373, 410, 411, 692, 693, 766, 877, 885, 886, 887, 875, 937, 990, 991, 992, 993, 994, 995, 1006, 1008,
          1010, 1022, 1023}
# Cueva Cambiante solo los daba con un evento que nunca se repartió.
ALTERING_CAVE = {179, 180, 181, 190, 204, 205, 213, 216, 217, 228, 229, 234, 235}
FROM_OTHER_PRODUCTS = {'colosseum-bonus-disc-jpn', 'colosseum-bonus-disc-us', 'pokemon-channel-pal', 'pokemon-ranger'}
GEN4_EVENTS = {251, 386, 489, 490, 491, 492, 493}
# Lo que no ha salido en Pokémon GO a 17-12-2026: onemorecatch.site. Las formas, por los gráficos que incluye el juego.
GO_MISSING = {489, 490, 493, 746, 772, 773, 801, 833, 834, 868, 869, 871, 875, 878, 879, 880, 881, 882, 883, 896, 897, 898, 902, 951, 952, 953,
              954, 963, 964, 967, 976, 981, 984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008,
              1009, 1010, 1014, 1015, 1016, 1017, 1018, 1020, 1021, 1022, 1023, 1024, 1025}
GO_MISSING_FORMS = {'floette-eternal', 'magearna-original', 'vivillon-fancy', 'vivillon-poke-ball', 'zarude-dada', 'ursaluna-bloodmoon'}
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
    ('firered', 'Rojo Fuego', 3, 'Game Boy Advance', 'f0592b', dict(v=[10], minus=ALTERING_CAVE)),
    ('leafgreen', 'Verde Hoja', 3, 'Game Boy Advance', '5cb531', dict(v=[11], minus=ALTERING_CAVE)),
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
    ('sun', 'Sol', 7, 'Nintendo 3DS', 'f08c2a', dict(v=[27], minus={792})),
    ('moon', 'Luna', 7, 'Nintendo 3DS', '5b62b8', dict(v=[28], minus={791})),
    ('ultra-sun', 'Ultrasol', 7, 'Nintendo 3DS', 'e2622b', dict(v=[29], minus={792})),
    ('ultra-moon', 'Ultraluna', 7, 'Nintendo 3DS', '7a4fb5', dict(v=[30], minus={791})),
    ('lets-go-pikachu', "Let's Go, Pikachu!", 7, 'Nintendo Switch', 'f5cb3a', dict(v=[31], within=[26], minus={53})),
    ('lets-go-eevee', "Let's Go, Eevee!", 7, 'Nintendo Switch', 'b67a45', dict(v=[32], within=[26])),
    ('sword', 'Espada', 8, 'Nintendo Switch', '22a3dc', dict(v=[33], within=[27])),
    ('sword-pass', 'Espada: Pase de expansión', 8, 'Nintendo Switch', '1c83b8', dict(v=[35, 36], within=[28, 29], of='sword')),
    ('shield', 'Escudo', 8, 'Nintendo Switch', 'd8325f', dict(v=[34], within=[27])),
    ('shield-pass', 'Escudo: Pase de expansión', 8, 'Nintendo Switch', 'a9264b', dict(v=[50, 51], within=[28, 29], of='shield')),
    ('brilliant-diamond', 'Diamante Brillante', 8, 'Nintendo Switch', '4aa3dd', dict(span=493, minus=PEARL | GEN4_EVENTS)),
    ('shining-pearl', 'Perla Reluciente', 8, 'Nintendo Switch', 'dd86ad', dict(span=493, minus=DIAMOND | GEN4_EVENTS)),
    ('legends-arceus', 'Leyendas: Arceus', 8, 'Nintendo Switch', '5a7d9a', dict(dex=[30])),
    ('scarlet', 'Escarlata', 9, 'Nintendo Switch', 'e0402f', dict(dex=[31], minus=VIOLET)),
    ('scarlet-dlc', 'Escarlata: El tesoro oculto del Área Cero', 9, 'Nintendo Switch', 'b52f22', dict(dex=[32, 33], minus=VIOLET | {1009}, of='scarlet')),
    ('violet', 'Púrpura', 9, 'Nintendo Switch', '8a3fa8', dict(dex=[31], minus=SCARLET)),
    ('violet-dlc', 'Púrpura: El tesoro oculto del Área Cero', 9, 'Nintendo Switch', '6b2f86', dict(dex=[32, 33], minus=SCARLET | {1010}, of='violet')),
    ('legends-za', 'Leyendas: Z-A', 9, 'Nintendo Switch', '2fa866', dict(dex=[34])),
    ('legends-za-dlc', 'Leyendas: Z-A - Megadimensión', 9, 'Nintendo Switch', '6a55c9', dict(dex=[35], of='legends-za')),
    ('pokopia', 'Pokémon Pokopia', 9, 'Nintendo Switch 2', 'a678d6', dict(plus={'palidachu', 'maestro-smeargle', 'musgorlax'})),
    ('go', 'Pokémon GO', 0, 'Móvil', '2f7fd6', dict(span=1025, minus=GO_MISSING)),
]

GB = 'Nintendo_-_Game_Boy@dfc8360a9729d3297782152e9b429427e7f0665d'
GBC = 'Nintendo_-_Game_Boy_Color@6703a6c4eb38eb9f225abc3c09a012929ebf468f'
GBA = 'Nintendo_-_Game_Boy_Advance@61ed0fc280983a4d108a2835991bffe44fc1c303'
DS = 'Nintendo_-_Nintendo_DS@7ea3cd6cc33ca669ef20f9a01442686a4f0a6b94'
N3DS = 'Nintendo_-_Nintendo_3DS@a1e242aca9d194ba7c168e38e14c637ff206189f'


def boxart(repo, name):
    return f'https://cdn.jsdelivr.net/gh/libretro-thumbnails/{repo}/Named_Boxarts/{quote(name)}.png'


def gametdb(path):
    return f'https://art.gametdb.com/{path}.jpg'


def wikidex(path):
    path = quote(path)
    return f"https://images.wikidexcdn.net/mwuploads/wikidex/thumb/{path}/400px-{path.rsplit('/', 1)[1]}"


COVERS = {
    'red': boxart(GB, 'Pokemon - Edicion Roja (Spain) (SGB Enhanced)'),
    'blue': boxart(GB, 'Pokemon - Edicion Azul (Spain) (SGB Enhanced)'),
    'yellow': boxart(GB, 'Pokemon - Edicion Amarilla - Edicion Especial Pikachu (Spain) (CGB+SGB Enhanced)'),
    'gold': boxart(GBC, 'Pokemon - Edicion Oro (Spain) (SGB Enhanced) (GB Compatible)'),
    'silver': boxart(GBC, 'Pokemon - Edicion Plata (Spain) (SGB Enhanced) (GB Compatible)'),
    'crystal': boxart(GBC, 'Pokemon - Edicion Cristal (Spain)'),
    'ruby': boxart(GBA, 'Pokemon - Edicion Rubi (Spain)'),
    'sapphire': boxart(GBA, 'Pokemon - Edicion Zafiro (Spain)'),
    'emerald': boxart(GBA, 'Pokemon - Edicion Esmeralda (Spain)'),
    'firered': boxart(GBA, 'Pokemon - Edicion Rojo Fuego (Spain)'),
    'leafgreen': boxart(GBA, 'Pokemon - Edicion Verde Hoja (Spain)'),
    'diamond': boxart(DS, 'Pokemon - Edicion Diamante (Spain) (Rev 5)'),
    'pearl': gametdb('ds/coverM/ES/APAS'),
    'platinum': wikidex('f/f4/latest/20211108120853/Carátula_Pokémon_Platino_(ESP).png'),
    'heartgold': boxart(DS, 'Pokemon - Edicion Oro HeartGold (Spain)'),
    'soulsilver': boxart(DS, 'Pokemon - Edicion Plata SoulSilver (Spain)'),
    'black': boxart(DS, 'Pokemon - Edicion Negra (Spain) (NDSi Enhanced)'),
    'white': boxart(DS, 'Pokemon - Edicion Blanca (Spain) (NDSi Enhanced)'),
    'black-2': boxart(DS, 'Pokemon - Edicion Negra 2 (Spain) (NDSi Enhanced)'),
    'white-2': boxart(DS, 'Pokemon - Edicion Blanca 2 (Spain) (NDSi Enhanced)'),
    'x': boxart(N3DS, 'Pokemon X (Europe) (En,Ja,Fr,De,Es,It,Ko)'),
    'y': boxart(N3DS, 'Pokemon Y (Europe) (En,Ja,Fr,De,Es,It,Ko)'),
    'omega-ruby': wikidex('5/5d/latest/20150827182103/Carátula_Pokémon_Rubí_Omega.png'),
    'alpha-sapphire': wikidex('a/a6/latest/20150827181525/Carátula_Pokémon_Zafiro_Alfa.png'),
    'sun': wikidex('9/9b/latest/20160906014708/Carátula_Pokémon_Sol.png'),
    'moon': wikidex('7/73/latest/20160906014824/Carátula_Pokémon_Luna.png'),
    'ultra-sun': wikidex('7/71/latest/20170823154238/Carátula_Pokémon_Ultrasol.png'),
    'ultra-moon': wikidex('f/fb/latest/20170823154054/Carátula_Pokémon_Ultraluna.png'),
    'lets-go-pikachu': wikidex("b/b3/latest/20180530021112/Carátula_Pokémon_Let's_Go_Pikachu.png"),
    'lets-go-eevee': wikidex("d/d4/latest/20180530021237/Carátula_Pokémon_Let's_Go_Eevee.png"),
    'sword': gametdb('switch/coverHQ/ES/ALZAA'),
    'sword-pass': gametdb('switch/coverM/US/ALZAD'),
    'shield': gametdb('switch/coverM/ES/ALZBA'),
    'shield-pass': gametdb('switch/coverM/US/ALZBC'),
    'brilliant-diamond': wikidex('1/12/latest/20210526132424/Carátula_Pokémon_Diamante_Brillante.png'),
    'shining-pearl': wikidex('1/13/latest/20210526132407/Carátula_Pokémon_Perla_Reluciente.png'),
    'legends-arceus': wikidex('d/d7/latest/20210526132431/Carátula_Leyendas_Pokémon_Arceus.png'),
    'scarlet': wikidex('d/d5/latest/20220601144723/Carátula_Pokémon_Escarlata.png'),
    'scarlet-dlc': wikidex('8/8d/latest/20230926212813/Pokémon_Escarlata_+_El_tesoro_oculto_del_Área_Cero.png'),
    'violet': wikidex('3/31/latest/20220601144858/Carátula_Pokémon_Púrpura.png'),
    'violet-dlc': wikidex('d/db/latest/20230926212823/Pokémon_Púrpura_+_El_tesoro_oculto_del_Área_Cero.png'),
    'legends-za': wikidex('e/e9/latest/20250528133349/Carátula_Leyendas_Pokémon_Z-A_(Switch).png'),
    'legends-za-dlc': wikidex('f/fa/latest/20250912182757/Ilustración_Leyendas_Pokémon_Z-A_Megadimensión.png'),
    'pokopia': wikidex('0/09/latest/20251113151955/Carátula_Pokémon_Pokopia.png'),
    'go': wikidex('b/b7/latest/20160706232545/Icono_Pokémon_GO.png'),
}
NO_BREEDING = {'lets-go-pikachu', 'lets-go-eevee'}
REGIONAL_HOME = {
    'alola': {'sun', 'moon', 'ultra-sun', 'ultra-moon', 'lets-go-pikachu', 'lets-go-eevee'},
    'galar': {'sword', 'shield', 'sword-pass', 'shield-pass'}, 'hisui': {'legends-arceus'}, 'paldea': {'scarlet', 'violet'},
}
SCARLET_ALOLA, VIOLET_ALOLA = {37, 38}, {27, 28}
BLUEBERRY_ALOLA = {50, 51, 74, 75, 76, 88, 89, 103}
ORAS = 'omega-ruby', 'alpha-sapphire'
VERSION_FORMS = {'tauros-paldea-blaze-breed': {'scarlet'}, 'tauros-paldea-aqua-breed': {'violet'}, 'basculin-white-striped': {'legends-arceus', 'scarlet-dlc', 'violet-dlc'},
                 'floette-eternal': {'legends-za'}, 'dialga-origin': {'legends-arceus'}, 'palkia-origin': {'legends-arceus'}, 'gimmighoul-roaming': set(),
                 'deoxys-attack': {'firered', *ORAS}, 'deoxys-defense': {'leafgreen', *ORAS}, 'deoxys-speed': {'emerald', *ORAS}}


def obtainable(rows, species, pokemon, forms):
    generation = {int(s['id']): int(s['generation_id']) for s in species}
    parent = {int(s['id']): int(s['evolves_from_species_id']) for s in species if s['evolves_from_species_id']}
    sterile = {int(s['id']) for s in species if s['is_legendary'] == '1' or s['is_mythical'] == '1'}
    sterile |= {int(r['species_id']) for r in rows('pokemon_egg_groups') if r['egg_group_id'] == NO_EGGS} - set(parent.values()) - {172, 173, 174, 175}
    dex, wild, wild_pokemon = collections.defaultdict(set), collections.defaultdict(set), collections.defaultdict(set)
    for r in rows('pokemon_dex_numbers'):
        dex[int(r['pokedex_id'])].add(int(r['species_id']))
    methods = {r['id'] for r in rows('encounter_methods') if r['identifier'] in FROM_OTHER_PRODUCTS}
    gifted = {r['id'] for r in rows('encounter_slots') if r['encounter_method_id'] in methods}
    for r in rows('encounters'):
        if r['encounter_slot_id'] in gifted: continue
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
            if gid == 'go': return sid in found and fid not in GO_MISSING_FORMS and not fid.endswith('-cap')
            if fid in VERSION_FORMS: return gid in VERSION_FORMS[fid]
            if fid.endswith('-cap'): return False
            if group in REGIONAL_HOME:
                if gid == 'scarlet-dlc' and group == 'alola': return sid in SCARLET_ALOLA | BLUEBERRY_ALOLA
                if gid == 'violet-dlc' and group == 'alola': return sid in VIOLET_ALOLA | BLUEBERRY_ALOLA
                return sid in found and (gid in REGIONAL_HOME[group] or fid in seen)
            if group == 'female': return gen >= 4 and sid in found
            return sid in found and fid in introduced and group_generation[introduced[fid]] <= gen

        out.append([gid, name, gen, console, color, rule.get('of', 0), COVERS[gid], sorted(found), [i for i, f in enumerate(forms) if has_form(f[0], f[1], f[3])]])
    return out
