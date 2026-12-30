# Plan y decisiones

## Fuentes comprobadas

| Dato | Fuente | Cobertura |
|---|---|---|
| Nombres, tipos, descripciones, evoluciones, encuentros | PokeAPI (CSV), procesados por `tools/build_data.py` | 1025 especies en español |
| Renders | PokeAPI/sprites, carpeta `home` | 1025 normales y shiny |
| Modelos 3D | Pokemon-HOME-GLB-Models (Lilothestitch16) | 1025 especies, normal y shiny; ~250–550 KB cada uno, sin texturas |
| Texturas, materiales y animación | Pokemon-HOME-Unity-Models (Lilothestitch16) | Todos los materiales de los modelos |
| Portadas | WikiDex (en español), libretro-thumbnails y GameTDB, en `tools/games.py` | Los 45 juegos; los pases de Espada y Escudo, sin versión española |
| Gritos | PokeAPI/cries, con la versión fijada | Todas las especies y formas; unos 17 KB cada uno |
| Pokémon GO | One More Catch, a 17-12-2026 | 960 especies; las formas se deducen de los gráficos que incluye el juego |
| Exclusivos de Diamante Brillante/Perla Reluciente y Escarlata/Púrpura | Serebii | Listas completas, con los DLC |

Los dos repositorios 3D no tienen licencia y el contenido es propiedad de Nintendo, Game Freak y The Pokémon Company. Por eso no se copia nada: el móvil lo pide a la fuente, con la versión fijada. Si el autor los retira, el 3D deja de cargar y la ficha enseña el render, salvo en el móvil que tenga hecha la descarga completa.

## Decisiones

- **HTML, CSS y JS sin framework ni compilación.** Lo único empaquetado es three.js (`vendor/three.js`), que se descarga al abrir la primera ficha.
- **three.js y no model-viewer**: los modelos vienen sin texturas y hay que montar el material a mano; model-viewer no lo permite.
- **Animaciones fieles al original, con retoques contados.** Algunas cambian de postura de golpe; `tools/cuts.json` apunta esos fotogramas y el visor los reparte en seis: detrás del corte o, si el número es negativo, delante (alas que se abren desde un tamaño casi nulo).
- **Registrar una forma registra su especie**; quitarla no la quita. Registrar un shiny registra también el normal; quitar el normal quita el shiny.
- **La ficha registra de uno en uno** con «Lo tengo» y «Shiny», por la misma regla que el modo edición, con vibración y «Deshacer». Completar una región se celebra.
- **Ajustes aparte**: copia, recuperación, sin conexión e instalación se abren desde el botón de la cabecera, no desde Progreso. Cada bloque empieza por su estado, y solo destaca el botón de copiar cuando hay cambios sin copia.
- **Atrás con el historial del navegador**: cada hoja, ficha o salto entre pestañas es una entrada (`route` y `depth` en `history.state`). Tocar la barra de abajo no las acumula. Recargar conserva la pestaña, no la altura ni los filtros.
- **Sin siluetas ni aspecto de álbum** (propuestos en la auditoría de diseño y descartados): lo que falta se ve en gris, más marcado, y lo shiny con acabado holográfico.
- **Modo edición: seleccionar y aplicar.** La selección se mantiene al cambiar de filtro y no guarda nada hasta pulsar Lo tengo, Shiny o Quitar. Salir con algo seleccionado permite volver.
- **Grupos para las tandas** (`groups` en `data/dex.json`): iniciales con sus evoluciones, y legendarios, singulares y bebés según PokeAPI.
- **Disponibilidad por juego**: donde hay tabla de encuentros se usa, completada con evoluciones y crianza. Donde no la hay se usa la Pokédex regional menos los exclusivos de la otra versión. Es una guía, no una garantía: no distingue eventos caducados.
- **Mega y Gigamax** se ven en la ficha pero no cuentan para la colección, porque no se pueden guardar.

- **Todo el contenido en un paquete que se copia al móvil** (`tools/pack.py` lo crea en el ordenador, `pack.js` lo instala, `sw.js` lo lee por trozos): imágenes, gritos, portadas, modelos, texturas y animaciones en `vitrina.pack`. Con él instalado la app no pide nada a otras webs. No se sube aquí: sería redistribuir contenido ajeno. Sin paquete, la app sigue enlazando a las fuentes.
- **Descarga desde la app** (`download.js`): el paquete está en trozos de 9,5 MB en un repositorio privado y se baja por la API de GitHub, porque los archivos de una «release» no se pueden leer desde otra web. Cada trozo se comprueba con su SHA-256 y se conserva si se corta. La clave se guarda solo en el móvil, fuera de la copia de seguridad.
- **Qué pierde el paquete**: las texturas, nada (WebP sin pérdida). La malla se guarda con 16 bits por eje (12 en normales y pesos) y las animaciones con menos decimales, por debajo de un píxel. El modelo shiny no se guarda porque su malla es la del normal; solo cambian los materiales.
- **Imágenes reducidas en el móvil si hace falta** (`sw.js`): al mirar se piden a wsrv.nl; si falla, el service worker baja la original, la reduce y no vuelve a intentarlo en 10 minutos.
- **Comparación de tamaño**: los modelos vienen en metros, así que se usan tal cual junto a una persona de 1,70 m. Los Gigamax y Eternamax vienen encogidos y se amplían a su altura de la Pokédex.
- **Pokémon GO como un juego más**: cuenta lo que ya ha salido, aunque hoy no aparezca. La lista está en `GO_MISSING`, en `tools/games.py`, y hay que actualizarla a mano.
- **Curiosidades sin WikiDex**: su `robots.txt` no admite recorridos automáticos, así que salen de PokéAPI. Las comparaciones las calcula `tools/facts.py` entre especies, sin contar formas ni megas; la frase de cada Pokémon está en `tools/facts.json` y resume descripciones de la Pokédex distintas de la que ya enseña la ficha.
- **Deslizar cambia de Pokémon, salvo sobre el modelo 3D**, donde arrastrar lo gira. Las flechas se quedan para pasar con el 3D delante y para lectores de pantalla.
- **Generaciones plegables**: el estado se recuerda en el móvil; con búsqueda o filtros todo sale desplegado.
- **Cómo capturarlo, por tipos de lugar y no ruta a ruta** (`scene.js`, `kit.js`, `places*.js`): hay más de 500 lugares y modelar cada uno no es viable. Hay 17 escenarios hechos con geometría propia, sin archivos ajenos, que cambian de aspecto según la región; tres son un sitio concreto (Ruta 4 de Galar, Área 2 de Paldea y las calles de Luminalia). La luz es ambiente, no dice a qué hora sale el Pokémon.
- **Orden de lo más fácil:** un encuentro seguro va antes que una aparición rara en el cielo (Let's Go), y lo que exige partida guardada de otro juego lo avisa y baja de puesto (`SAVES` en `tools/catch.py`).
- **Qué cuenta como «hoy»**: juegos de Switch y Switch 2 que se pueden comprar, sin eventos caducados. El orden va de lo más fácil a lo más raro y los juegos marcados como míos salen antes.
- **La escena se adapta al móvil**: si los fotogramas van lentos, baja la resolución y la cantidad de hierba. En pausa si la app no se ve y quieta con «reducir movimiento».

## Pasos

Datos, visor 3D, rejilla y edición, juegos, ficha, copia y PWA, pruebas a 412 y 360 px, publicación.

## Límites conocidos

- Con la letra del sistema muy grande y 320 px de ancho, dos botones se salen: falta medirlo en un móvil real.
- Las imágenes de los tres de Pokopia y su portada no van en el paquete sin conexión: se piden a la red la primera vez y quedan guardadas en el móvil. Los originales de los tres están en `pack/`, que no se publica.
- Los tres de Pokopia no tienen modelo 3D: el archivo de modelos solo cubre Pokémon HOME (comprobado el 26-12-2026). Se ve la ilustración oficial, con el botón 3D apagado.
- La copia se envía como `.txt` porque Android no deja compartir `.json`; el contenido es el mismo y se recupera igual.
- El paquete instalado no lleva versión: si algún día cambian las imágenes o los modelos, hay que volver a descargarlo a mano.
- Sin modelo 3D (se ve la imagen y se avisa): 48 megas de Leyendas Pokémon: Z-A y la forma astral de Terapagos.
- Qué sale en cada juego es aproximado: hasta la 8.ª generación, por capturas más evoluciones y crías; en Diamante Brillante, Perla Reluciente, Leyendas, Escarlata y Púrpura, por la Pokédex regional menos los exclusivos de la otra edición. No cuenta lo que solo llegó por evento o desde otro disco o juego en los casos de `ALTERING_CAVE`, `FROM_OTHER_PRODUCTS` y los `minus` de `tools/games.py`.
- Las portadas de GameTDB (Perla, Espada, Escudo y sus pases) no se pueden reducir en el móvil. Si wsrv.nl falla se ve la original, pero no queda guardada.
- Los logos de los juegos se piden a WikiDex la primera vez; el paquete sin conexión no los lleva y sin red sale el nombre del juego en texto.
