# Vitrina

Pokédex personal de colección para el móvil: qué Pokémon tengo, cuáles me faltan, cuáles en shiny, qué juegos tengo y qué puedo conseguir en ellos. Se instala como app y funciona sin conexión con lo ya visto, o con todo si se instala el paquete `vitrina.pack` desde Ajustes (se crea con `tools/pack.py`, se parte con `tools/split.py` y se descarga de un repositorio privado con una clave de solo lectura; no está en este). La colección se guarda solo en el dispositivo.

Proyecto personal no oficial, sin ánimo de lucro ni relación con Nintendo, Game Freak, Creatures o The Pokémon Company, dueños de los personajes, imágenes y modelos. Este repositorio no contiene copias de ese material: la app lo pide a su fuente.

## Fuentes

- Datos e imágenes: [PokéAPI](https://github.com/PokeAPI).
- Curiosidades: calculadas con los datos de PokéAPI o resumidas de las descripciones de la Pokédex, en `tools/facts.py`.
- Modelos 3D, texturas y animaciones: archivo de [Lilothestitch16](https://github.com/Lilothestitch16) en GitHub.
- Gritos: [PokeAPI/cries](https://github.com/PokeAPI/cries).
- Portadas: [libretro-thumbnails](https://github.com/libretro-thumbnails), [WikiDex](https://www.wikidex.net) y [GameTDB](https://www.gametdb.com).
- Qué ha salido en Pokémon GO: [One More Catch](https://www.onemorecatch.site/pokemon-go-missing-unreleased-unavailable/), a 17 de diciembre de 2026.
- Palidachu, Maestro Smeargle y Musgorlax: imágenes oficiales enlazadas desde [WikiDex](https://www.wikidex.net).
- Cómo se captura cada Pokémon en los juegos que se venden hoy: tablas de [PKHeX](https://github.com/kwsch/PKHeX), de donde se toman solo los datos (juego, lugar, método y nivel), y tablas de evolución y crianza de PokéAPI. Qué tipo de sitio es cada lugar, en `tools/places.json`, comprobado en WikiDex cuando el nombre no basta.
- Logos de los juegos: enlazados desde [WikiDex](https://www.wikidex.net).
- Reducción de imágenes: [wsrv.nl](https://wsrv.nl).
- [three.js](https://threejs.org) (MIT) y letra [Nunito](https://github.com/googlefonts/nunito) (OFL).

## Publicar un cambio

Antes de subir nada, `node tools/tests/run.js` pasa todas las pruebas (necesita Chrome, Node y Python).

No hay compilación. Tras cambiar algo, `python3 tools/release.py` actualiza la versión en `sw.js` para que el móvil descargue lo nuevo; después se suben los ficheros.

`tools/build_data.py` y `tools/build_models.py` regeneran `data/`; cada uno explica al principio qué necesita. `tools/facts.py` regenera las curiosidades a partir de `tools/facts.json`. `tools/games.py` contiene la lista de juegos. `tools/catch.py` regenera `data/catch.json`; `node tools/lugares.js --fondos` vuelve a fotografiar los escenarios para la ficha, y con otros argumentos los enseña con un Pokémon. `tools/three-entry.js` dice qué lleva `vendor/three.js` y cómo empaquetarlo.

Requisitos y decisiones en `docs/`.
