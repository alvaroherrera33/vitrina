# Requisitos

App web personal, solo para móvil, para llevar la colección de Pokémon de una persona. Proyecto no oficial.

| # | Requisito | Se da por bueno cuando |
|---|---|---|
| R1 | Pokédex nacional completa (1025 especies) y formas coleccionables | Todas aparecen con nombre en español y render |
| R2 | Ver y registrar por separado; registrar «lo tengo» y «lo tengo shiny» de uno en uno o por tandas | Fuera del modo edición solo la cambian los botones «Lo tengo» y «Shiny» de la ficha, con «Deshacer». En él se selecciona tocando, arrastrando, por generación, grupo, tipo, juego o lista de números y nombres, y se aplica de una vez, con deshacer |
| R3 | Filtros: tengo, me faltan, shinys, generación, tipo, juego; búsqueda por nombre y número | Se combinan entre sí |
| R4 | Progreso total y por generación, normal y shiny | Cifras calculadas de lo marcado |
| R5 | Juegos de la saga principal y Pokémon GO: tengo / me faltan | Se marcan y se guardan. Al marcar una edición, su pareja (Espada y Escudo) y sus expansiones se ocultan al salir de la pestaña, y se dice cuántas no se ven; al desmarcarla vuelven. Quitar un juego ofrece deshacer |
| R6 | Qué sale en cada juego y qué me falta que pueda conseguir en los que tengo | Lista accesible desde el juego y como filtro |
| R7 | Ficha con modelo 3D girable, normal y shiny; tipos, descripción, evoluciones, formas | Gira con el dedo; si no hay 3D se ve el render y se dice |
| R8 | Aspecto cercano a la app de cajas de Nintendo, con nombre y marca propios | Rejilla por generación, sin cajas; colores suaves, transiciones |
| R9 | Instalable, rápida, funciona sin conexión con lo ya visto | Manifest y service worker |
| R10 | Progreso en el dispositivo, copia exportable e importable | Exportar, borrar e importar devuelve lo mismo |
| R11 | Sin copias de modelos ni imágenes en el repositorio | Solo enlaces a la fuente original |
| R12 | Portada de cada juego | Las 45 cargan |
| R13 | Plegar y desplegar los Pokémon por generación, una o todas | Se recuerda al recargar; al buscar sale todo desplegado |
| R14 | Tener todo el contenido en el móvil, optimizado, sin depender de las fuentes | Se descarga de golpe desde Ajustes, con avance, pausa y reanudación, o se elige el archivo. Con el paquete instalado no sale ninguna petición a otra web |
| R15 | Oír el grito de cada Pokémon | Suena al tocar el botón; una vez oído, también sin red |
| R16 | Comparar el tamaño con una persona en 3D | La escala coincide con la altura de la Pokédex, también en Gigamax |
| R17 | Abrir un juego desde la ficha de un Pokémon | La hoja sale encima y, al marcar el juego, la ficha se actualiza |
| R18 | Ver cada Pokémon en imagen o en 3D | Botón en la ficha; se recuerda la elección |
| R19 | Unas pocas curiosidades de cada Pokémon | Tres como mucho por ficha; si no hay ninguna, no sale el apartado. Comprobables en los datos y también sin conexión |
| R20 | Palidachu, Maestro Smeargle y Musgorlax como ocasión especial, con Pokopia como juego, y nada más de él para no hacer spoilers | Salen al final en su propia sección. Se registran aparte: no cuentan en los 1025 ni en las formas, ni marcan a su especie. Sin shiny ni 3D. El juego cuenta solo estos tres |
| R21 | Que la copia de seguridad no dependa de acordarse | Con cambios sin copiar y 14 días sin copia, avisa al abrir con una franja que se puede cerrar, una vez al día como mucho. Desde Ajustes se envía a Drive u otra app |
| R22 | Pasar de Pokémon deslizando a los lados en la ficha | Izquierda, siguiente; derecha, anterior, dentro del filtro abierto. Bajar por la ficha, girar el 3D y mover las formas siguen igual |
| R24 | Saber cómo capturar cada Pokémon hoy, con una escena 3D fiel al sitio | La ficha enseña primero lo más fácil y pliega el resto. Al abrirlo, el Pokémon aparece en un lugar del tipo y la región de verdad, con el logo del juego. Si no se captura, dice de qué evoluciona o de quién nace; si no hay forma, lo dice y no inventa. Las letras se leen siempre |
| R25 | Volver siempre a donde estabas | Atrás cierra primero lo que esté abierto y luego devuelve a Juegos, a Progreso o a la Pokédex anterior, a la misma altura. No sale de la app mientras quede algo por deshacer |

Fuera de alcance: Colosseum/XD y juegos secundarios, tótems, tamaños de Pumpkaboo, combinaciones de dulce de Alcremie, sincronización entre dispositivos.
