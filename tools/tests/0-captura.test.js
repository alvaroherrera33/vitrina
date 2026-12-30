// «Cómo capturarlo hoy», con un catálogo de prueba en lugar de data/catch.json.
const METHODS = ['Salvaje', 'Regalo', 'Surf', 'Salvaje en el cielo', 'Encuentro fijo', 'Regalo con otra partida'], LOGO = 'https://images.wikidexcdn.net/x.png';
const NONE = 'No se captura en los juegos que se venden hoy: solo llega por eventos o desde otro juego.';
const both = (a, b, entries) => ({ [a]: entries, [b]: entries });
const CATALOG = {
  methods: METHODS, scenes: ['campo', 'lago', 'ciudad'], logos: { sword: LOGO, shield: LOGO },
  places: [['Ruta 4', 0], ['Área Silvestre', 0], ['Área 2 (Sur)', 0], ['Ciudad Azulona', 2]],
  regions: Object.fromEntries(['firered', 'sword', 'shield', 'sword-pass', 'shield-pass', 'lets-go-eevee', 'shining-pearl', 'scarlet', 'violet'].map(g => [g, [g === 'scarlet' || g === 'violet' ? 'paldea' : 'galar', 0]])),
  saves: { 'shining-pearl': { 385: 'Otro juego' } },
  games: {
    firered: { 133: [[1, 25, 25, [3]]] },
    ...both('sword', 'shield', { 133: [[0, 14, 16, [0]], [1, 10, 10, [1]]], 4: [[0, 5, 5, [1]]] }),
    'lets-go-eevee': { 144: [[3, 3, 56, [0]], [4, 50, 50, [1]]] }, 'shining-pearl': { 385: [[5, 5, 5, [1]]] },
    ...both('sword-pass', 'shield-pass', { 'raichu-alola': [[1, 30, 30, [1]]] }),
    ...both('scarlet', 'violet', { 999: [[1, 5, 5, [0]]], 133: [[0, 11, 30, [2, 1, 0]]], 183: [[2, 20, 24, []]] }),
  },
};

module.exports = async ({ send, run, load, is }) => {
  const fake = () => run(`(() => { const real = window.fetch; window.fetch = (url, o) => url === 'data/catch.json' ? Promise.resolve(new Response(${JSON.stringify(JSON.stringify(CATALOG))})) : real(url, o); })()`);
  const show = k => run(`(async () => { if (up('#ficha')) await tap('#ficha [data-close]', 500); $('#q').value = ''; cellOf('${k}').click(); for (let i = 0; i < 100 && !up('#ficha'); i++) await wait(50); await wait(700); })()`);
  const card = () => run(`[...document.querySelectorAll('#today .spot > *')].map(e => e.innerText.trim()).filter(Boolean)`);
  const rows = () => run(`[...document.querySelectorAll('#today li .played b')].map(e => e.textContent)`);
  // La pantalla pinta 3D de verdad y sin tarjeta gráfica va lenta: se espera a que se cierre, no un tiempo fijo.
  const back = () => run(`(async () => { history.back(); for (let i = 0; i < 100 && up('#catch'); i++) await wait(100); await wait(300); })()`);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await fake();

  await show('133');
  is('la mejor opción, con los gemelos unidos', await card(), ['Espada y Escudo', 'Área Silvestre', 'Nivel 10 · Regalo', 'También: salvaje en Ruta 4', 'Ver el lugar']);
  is('el resto, una fila por juego', await rows(), ['Rojo Fuego', 'Escarlata y Púrpura']);
  is('va justo antes de «Dónde conseguirlo»', await run(`$('#today').nextElementSibling.textContent`), 'Dónde conseguirlo');
  is('gemelos con la misma imagen la enseñan una vez, y si falla se oculta', await run(`[...document.querySelectorAll('#today .spot .logo')].map(i => i.hidden)`), [true]);
  is('plegado hasta que se toca', await run(`(async () => { const d = $('#today details'), a = d.open; await tap('#today summary'); return [a, d.open, $('#today summary').offsetHeight >= 44]; })()`), [false, true, true]);

  await show('144');
  is('el encuentro seguro va antes que la aparición rara', (await card()).slice(1), ['Área Silvestre', 'Nivel 50 · Encuentro fijo', 'También: salvaje en el cielo en Ruta 4', 'Ver el lugar']);
  await show('385');
  is('avisa si hace falta partida de otro juego', (await card()).slice(2, 4), ['Nivel 5 · Regalo con otra partida', 'Necesitas partida guardada de Otro juego']);
  await show('133');

  const place = () => run(`[$('#sceneHow').innerText, $('#scenePlace').innerText, $('#sceneMore').innerText, $('#sceneLevel').innerText, $('#sceneGame').innerText]`);
  await run(`tap('#today [data-see]', 500)`);
  is('sin el modelo, el lugar se pinta con la ilustración encima', await run(`(async () => { for (let i = 0; i < 100 && !$('#catch').classList.contains('live'); i++) await wait(200);
    return [$('#catch').classList.contains('live'), $('#sceneMon').hidden, $('#sceneNote').textContent]; })()`), [true, false, '']);
  is('abre la pantalla del lugar', [await run(`[up('#catch'), $('#ficha').inert, $('#catch').contains(document.activeElement)]`), await place()],
    [[true, true, true], ['Eevee de regalo', 'Área Silvestre', 'También: salvaje en Ruta 4', '10', 'Espada y Escudo']]);
  is('tres lugares distintos', await run(`[...document.querySelectorAll('#sceneTabs button')].map(b => [b.innerText, b.ariaPressed, b.offsetHeight >= 44])`),
    [['Área Silvestre', 'true', true], ['Ciudad Azulona', 'false', true], ['Área 2', 'false', true]]);
  await run(`tap('#sceneTabs button:nth-child(3)', 900)`);
  is('cambiar de pestaña cambia el texto', await place(), ['Eevee salvaje', 'Área 2 (Sur)', 'Y en 2 sitios más', '11–30', 'Escarlata y Púrpura']);
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true });
  await run('wait(300)');
  is('a 320 px no desborda nada', await run(`[...document.querySelectorAll('#catch *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > 320.5 || r.left < -.5); }).map(e => e.id || e.tagName)`), []);
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await back();
  is('Atrás cierra solo la pantalla', await run(`[up('#catch'), up('#ficha'), $('#ficha').inert]`), [false, true, false]);

  await run(`(async () => { await tap('#ficha [data-close]', 500); await tap('[data-tab=juegos]'); await tap('[data-game=scarlet] .tick'); await tap('[data-tab=pokedex]'); })()`);
  await show('133');
  is('primero el juego propio', (await card()).slice(0, 5), ['Escarlata y Púrpura', 'Área 2 (Sur)', 'Nivel 11–30 · Salvaje', 'Y en 2 sitios más', 'En tus juegos']);

  await show('6');
  is('evolución en dos pasos', (await card()).slice(0, 2), ['Captura a Charmander y evoluciónalo\nCharmeleon: Nv. 16\nCharizard: Nv. 36', 'Espada y Escudo']);
  await run(`tap('#today [data-see]', 500)`);
  is('la pantalla enseña al que se captura', [await run(`$('#sceneHow').innerText`), await run(`$('#sceneMon').alt`)], ['Charmander salvaje, para tener a Charizard', 'Charmander']);
  await back();

  await show('298');
  is('solo por cría', (await card())[0], 'Cría a un Marill');
  await run(`tap('#today [data-see]', 500)`);
  is('en el agua, sin lugar: lago y la región', await run(`[$('#scenePlace').innerText, $('#catch').style.getPropertyValue('--photo')]`), ['Paldea', 'url(img/lugares/lago.webp)']);
  await back();

  await show('26');
  is('Raichu normal no hereda la forma de Alola', await run(`$('#today p').textContent`), NONE);
  await run(`tap([...document.querySelectorAll('.variants button')].find(b => b.innerText.includes('Alola')), 500)`);
  is('forma regional y expansión nombrada', (await card()).slice(0, 2), ['Espada y Escudo\nPase de expansión', 'Área Silvestre']);

  await show('150');
  is('sin opciones lo dice', await run(`$('#today p').textContent`), NONE);
  await show('999');
  await run(`tap([...document.querySelectorAll('.variants button')].find(b => b.innerText.includes('Andante')), 500)`);
  is('a Gimmighoul Andante no se le inventa una captura', await run(`[$('#where').childElementCount > 0, $('#today p').innerText]`), [true, 'No hay un lugar anotado para esta forma. Debajo tienes los juegos en los que está.']);
};
