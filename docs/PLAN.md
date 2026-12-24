# Plan y decisiones

## Fuentes comprobadas

| Dato | Fuente | Cobertura |
|---|---|---|
| Nombres, tipos, descripciones, evoluciones, encuentros | PokeAPI (CSV), procesados por `tools/build_data.py` | 1025 especies en español |
| Renders | PokeAPI/sprites, carpeta `home` | 1025 normales y shiny |
| Modelos 3D | Pokemon-HOME-GLB-Models (Lilothestitch16) | 1025 especies, normal y shiny; ~250–550 KB cada uno, sin texturas |
| Texturas, materiales y animación | Pokemon-HOME-Unity-Models (Lilothestitch16) | Todos los materiales de los modelos |
| Portadas | WikiDex (en español), libretro-thumbnails y GameTDB, en `tools/games.py` | Los 44 juegos; los pases de Espada y Escudo, sin versión española |
| Gritos | PokeAPI/cries, con la versión fijada | Todas las especies y formas; unos 17 KB cada uno |
| Pokémon GO | One More Catch, a 17-12-2026 | 960 especies; las formas se deducen de los gráficos que incluye el juego |
| Exclusivos de Diamante Brillante/Perla Reluciente y Escarlata/Púrpura | Serebii | Listas completas, con los DLC |

Los dos repositorios 3D no tienen licencia y el contenido es propiedad de Nintendo, Game Freak y The Pokémon Company. Por eso no se copia nada: el móvil lo pide a la fuente, con la versión fijada. Si el autor los retira, el 3D deja de cargar y la ficha enseña el render, salvo en el móvil que tenga hecha la descarga completa.

## Decisiones

- **HTML, CSS y JS sin framework ni compilación.** Lo único empaquetado es three.js (`vendor/three.js`), que se descarga al abrir la primera ficha.
- **three.js y no model-viewer**: los modelos vienen sin texturas y hay que montar el material a mano; model-viewer no lo permite.
- **Marcar una forma marca su especie**; desmarcarla no la desmarca.
- **Disponibilidad por juego**: donde hay tabla de encuentros se usa, completada con evoluciones y crianza. Donde no la hay se usa la Pokédex regional menos los exclusivos de la otra versión. Es una guía, no una garantía: no distingue eventos caducados.
- **Mega y Gigamax** se ven en la ficha pero no cuentan para la colección, porque no se pueden guardar.

- **Descarga completa al móvil, no al repositorio** (`offline.js`): imágenes, modelos, texturas y animaciones se guardan comprimidos en la caché del service worker, 1,1 GB en vez de 7,7. Copiarlos aquí sería redistribuir contenido ajeno y roza el límite de 1 GB de GitHub Pages.
- **Imágenes reducidas en el móvil si hace falta** (`sw.js`): al mirar se piden a wsrv.nl; si falla, el service worker baja la original, la reduce y no vuelve a intentarlo en 10 minutos. La descarga completa las reduce siempre en el móvil, porque wsrv.nl corta a quien pide miles seguidas: baja unos 380 MB para guardar 90.
- **Comparación de tamaño**: los modelos vienen en metros, así que se usan tal cual junto a una persona de 1,70 m. Los Gigamax y Eternamax vienen encogidos y se amplían a su altura de la Pokédex.
- **Pokémon GO como un juego más**: cuenta lo que ya ha salido, aunque hoy no aparezca. La lista está en `GO_MISSING`, en `tools/games.py`, y hay que actualizarla a mano.
- **Regiones plegables**: el estado se recuerda en el móvil; con búsqueda o filtros todo sale desplegado.

## Pasos

Datos, visor 3D, rejilla y marcado, juegos, ficha, copia y PWA, pruebas a 412 y 360 px, publicación.

## Límites conocidos

- Sin modelo 3D (se ve la imagen y se avisa): 48 megas de Leyendas Pokémon: Z-A y la forma astral de Terapagos.
- Qué sale en cada juego es aproximado: hasta la 8.ª generación, por capturas más evoluciones y crías; en Diamante Brillante, Perla Reluciente, Leyendas, Escarlata y Púrpura, por la Pokédex regional menos los exclusivos de la otra edición.
- Las portadas de GameTDB (Perla, Espada, Escudo y sus pases) no se pueden reducir en el móvil. Si wsrv.nl falla se ve la original, pero no queda guardada.
