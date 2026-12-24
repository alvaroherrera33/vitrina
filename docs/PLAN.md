# Plan y decisiones

## Fuentes comprobadas

| Dato | Fuente | Cobertura |
|---|---|---|
| Nombres, tipos, descripciones, evoluciones, encuentros | PokeAPI (CSV), procesados por `tools/build_data.py` | 1025 especies en español |
| Renders | PokeAPI/sprites, carpeta `home` | 1025 normales y shiny |
| Modelos 3D | Pokemon-HOME-GLB-Models (Lilothestitch16) | 1025 especies, normal y shiny; ~250–550 KB cada uno, sin texturas |
| Texturas, materiales y animación | Pokemon-HOME-Unity-Models (Lilothestitch16) | Todos los materiales de los modelos |
| Exclusivos de Diamante Brillante/Perla Reluciente y Escarlata/Púrpura | Serebii | Listas completas, con los DLC |

Los dos repositorios 3D no tienen licencia y el contenido es propiedad de Nintendo, Game Freak y The Pokémon Company. Por eso no se copia nada: el móvil lo pide a la fuente, con la versión fijada. Consecuencia: si el autor los retira, el 3D deja de cargar y la ficha enseña el render.

## Decisiones

- **HTML, CSS y JS sin framework ni compilación.** Lo único empaquetado es three.js (`vendor/three.js`), que se descarga al abrir la primera ficha.
- **three.js y no model-viewer**: los modelos vienen sin texturas y hay que montar el material a mano; model-viewer no lo permite.
- **Marcar una forma marca su especie**; desmarcarla no la desmarca.
- **Disponibilidad por juego**: donde hay tabla de encuentros se usa, completada con evoluciones y crianza. Donde no la hay se usa la Pokédex regional menos los exclusivos de la otra versión. Es una guía, no una garantía: no distingue eventos caducados.
- **Mega y Gigamax** se ven en la ficha pero no cuentan para la colección, porque no se pueden guardar.

## Pasos

Datos, visor 3D, rejilla y marcado, juegos, ficha, copia y PWA, pruebas a 412 y 360 px, publicación.

## Límites conocidos

- Sin modelo 3D (se ve la imagen y se avisa): 48 megas de Leyendas Pokémon: Z-A y la forma astral de Terapagos.
- Qué sale en cada juego es aproximado: hasta la 8.ª generación, por capturas más evoluciones y crías; en Diamante Brillante, Perla Reluciente, Leyendas, Escarlata y Púrpura, por la Pokédex regional menos los exclusivos de la otra edición.
- Las miniaturas pasan por wsrv.nl. Si falla, se usa la imagen original.
