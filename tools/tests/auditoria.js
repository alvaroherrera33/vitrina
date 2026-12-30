// Lo que pidió la auditoría de diseño. Lo llama 1-app.test.js al final.
module.exports = async ({ send, run, load, is }) => {
  const fresh = async (state = {}) => { await run(`localStorage.clear(); localStorage.vitrina = ${JSON.stringify(JSON.stringify({ backup: Date.now(), ...state }))}; 0`); await load(); };
  const escape = async () => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await run('wait(450)');
  };
  // Botones a la vista más pequeños que un dedo.
  const small = scope => run(`[...document.querySelectorAll('${scope}')].flatMap(root => [...root.querySelectorAll('button, summary')]).filter(b => b.offsetParent && !b.closest('[hidden], .cells, .strip'))
    .filter(b => b.offsetWidth < 44 || b.offsetHeight < 44).map(b => b.id || b.className || b.textContent.trim().slice(0, 30))`);

  await fresh();
  is('la primera casilla se ve sin desplazar', await run(`cellOf('1').getBoundingClientRect().bottom < 420`));
  is('botones de la Pokédex de 44 o más', await small('#pokedex, #nav'), []);

  // P3: ni una casilla asoma por encima de la franja fija.
  await run(`(async () => { scrollTo(0, 900); await wait(400); })()`);
  is('nada se cuela entre la barra fija y la región', await run(`(() => { const end = $('#pokedex .tools').getBoundingClientRect().bottom + 44; let seen = 0;
    for (let y = 1; y < end; y += 3) for (const x of [30, 105, 180, 255, 330]) seen += Boolean(document.elementFromPoint(x, y)?.closest('.cell'));
    return seen; })()`), 0);
  await run(`scrollTo(0, 0); 0`);

  // F1: marcar y deshacer desde la ficha.
  await run(`(async () => { cellOf('1').click(); await wait(500); })()`);
  const marks = `[store().own ?? [], store().shiny ?? [], $('#have').ariaPressed, $('#haveShiny').ariaPressed]`;
  is('botones de la ficha', await run(`[$('#have').tagName, $('#haveShiny').tagName, $('#have').ariaPressed]`), ['BUTTON', 'BUTTON', 'false']);
  is('«Lo tengo» desde la ficha', await run(`(async () => { await tap('#have'); return ${marks}; })()`), [['1'], [], 'true', 'false']);
  is('deshacer desde la ficha', await run(`(async () => { await tap('#toast button'); return ${marks}; })()`), [[], [], 'false', 'false']);
  is('el shiny registra también el normal', await run(`(async () => { await tap('#haveShiny'); return ${marks}; })()`), [['1'], ['1'], 'true', 'true']);
  is('quitar el normal quita el shiny', await run(`(async () => { await tap('#have'); return ${marks}; })()`), [[], [], 'false', 'false']);
  await run(`tap('#have')`);
  is('botones de la ficha de 44 o más', await small('#ficha'), []);
  is('el control Imagen/3D no pisa al modelo', await run(`$('#poster').getBoundingClientRect().bottom <= $('#as').getBoundingClientRect().top + 1`));
  is('los botones de los lados llevan rótulo', await run(`[...document.querySelectorAll('#ficha [data-label]')].map(b => getComputedStyle(b, '::after').content.replaceAll('"', ''))`), ['Shiny', 'Grito', 'Tamaño', 'Animar']);
  is('la evolución ramificada va en rejilla', await run(`(async () => { await tap('#ficha [data-close]', 400); cellOf('133').click(); await wait(500);
    const tops = [...document.querySelectorAll('#info .fork > .step')].map(s => s.getBoundingClientRect().top); return [tops.length, new Set(tops.map(Math.round)).size]; })()`), [8, 3]);
  is('las barras de estadísticas se distinguen por valor', await run(`new Set([...document.querySelectorAll('#stats .bar i')].map(i => i.style.background)).size > 1`));
  await run(`tap('#ficha [data-close]', 400)`);
  is('la rejilla refleja lo marcado en la ficha', await run(`cellOf('1').classList.contains('on')`));

  // Escape, foco y fondo inerte.
  await run(`(async () => { cellOf('4').focus(); cellOf('4').click(); await wait(500); })()`);
  is('la ficha recibe el foco y el fondo queda inerte', await run(`[document.activeElement.id, $('#pokedex').inert, $('#nav').inert, $('#ficha').inert]`), ['ficha', true, true, false]);
  await run(`tap('#where button', 450)`);
  is('una hoja sobre la ficha la deja inerte', await run(`[up('#sheet'), $('#ficha').inert, $('#sheet').contains(document.activeElement)]`), [true, true, true]);
  await escape();
  is('Escape cierra solo la hoja', await run(`[up('#sheet'), up('#ficha'), $('#ficha').inert]`), [false, true, false]);
  await escape();
  is('Escape cierra la ficha y devuelve el foco', await run(`[up('#ficha'), $('#pokedex').inert, document.activeElement.dataset.k]`), [false, false, '4']);

  // P2: el estado se ve siempre, también con filtros puestos.
  await run(`(async () => { await tap('#openFilters'); await tap('#sheet [data-set=type][data-v="10"]'); await tap('#sheet [data-set=region][data-v="1"]'); await tap('#sheet .actions [data-close]', 400); await tap('[data-status=miss]'); })()`);
  is('estado y etiquetas a la vista a 360', await run(`[[...document.querySelectorAll('#status button')].map(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= 360 && r.height >= 44 && b.scrollWidth <= b.clientWidth; }),
    $('#status [aria-pressed=true]').innerText, $('#tokens').hidden, document.querySelectorAll('#tokens [data-drop]').length, document.documentElement.scrollWidth]`), [[true, true, true, true], 'Me faltan', false, 2, 360]);

  // E1-E4: edición compacta.
  await fresh();
  await run(`tap('#edit', 400)`);
  is('editando solo quedan las tandas y las casillas', await run(`[$('#pokedex .hero'), $('#pokedex .find'), $('#status'), $('#pickNone')].map(e => e.getClientRects().length).concat(cellOf('1').getBoundingClientRect().top < 140)`), [0, 0, 0, 0, true]);
  is('las tres herramientas caben', await run(`[...document.querySelectorAll('#pickTools button')].map(b => b.getBoundingClientRect().right <= 360)`), [true, true, true]);
  is('nombres sin ambigüedad', await run(`[$('#pickAll').innerText, $('.region [data-all]').innerText.replace(/\\s+/g, ' ')]`), ['Seleccionar todo', 'Toda la región']);
  await run(`tap(cellOf('1'))`);
  is('botones de la edición de 44 o más', await small('#pokedex, #editing'), []);
  is('salir con marcas sin guardar', await run(`(async () => { await tap('#editing [data-close]', 400); const t = [...$('#toast').children].map(e => e.innerText); await tap($('#toast').lastElementChild); return [...t, store().own ?? [], document.body.classList.contains('editing')]; })()`),
    ['Tienes 1 marcado sin guardar', 'Seguir', 'Descartar', [], false]);
  is('lo que filtra sigue a la vista al editar', await run(`(async () => { await tap('[data-status=miss]'); await tap('#edit', 400); const t = $('#tokens').innerText.trim(); await tap('#tokens [data-drop=status]'); const r = [t, $('#tokens').hidden]; await tap('#editing [data-close]', 400); return r; })()`), ['Me faltan', true]);

  // Celebración al completar una región.
  await fresh({ own: Array.from({ length: 150 }, (_, i) => String(i + 1)) });
  is('completar una región se celebra', await run(`(async () => { cellOf('151').click(); await wait(500); await tap('#have'); const t = $('#toast span').innerText; await tap('#ficha [data-close]', 400); return [t, $('#grid [data-region="1"]').classList.contains('full')]; })()`), ['¡Kanto al completo!', true]);

  // P1, P5, filtros: orden, formas con nombre y total sin contradicción.
  await fresh();
  is('«Ver» separa los especiales', await run(`(async () => { await tap('#openFilters'); const t = $('#found').innerText; const open = [...document.querySelectorAll('#sheet details')].map(d => d.open); await tap('#sheet [data-set=section][data-v=forms]'); await tap('#sheet .actions [data-close]', 400); return [t, open]; })()`), ['1025 + 3 especiales', [false, false]]);
  is('las formas se rotulan con su nombre', await run(`[...document.querySelectorAll('#grid .cell i')].slice(0, 2).map(i => i.innerText)`), ['Alola', 'Alola']);

  is('cada Unown lleva su letra', await run(`[...document.querySelectorAll('#grid .cell[data-k^="unown"] i')].slice(0, 3).map(i => i.textContent)`), ['B', 'C', 'D']);

  // F5: texto de los tipos con contraste suficiente.
  await run(`tap('#openFilters', 400)`);
  is('los 18 tipos se leen', await run(`[...document.querySelectorAll('#sheet .typegrid .chip')].filter(c => {
    const lum = css => css.match(/[\\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((+v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const s = getComputedStyle(c), [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((x, y) => y - x); return (a + .05) / (b + .05) >= 4.5; }).length`), 18);
  is('el asa arrastra la hoja hasta cerrarla', await run(`(() => { const r = $('#sheet .grab').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`).then(async ([x, y]) => {
    const touch = (type, at) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }] });
    await touch('touchStart', y);
    for (let i = 1; i <= 6; i++) await touch('touchMove', y + i * 30);
    await touch('touchEnd');
    return run(`wait(500).then(() => [up('#sheet'), history.state.depth])`);
  }), [false, 0]);

  // G1 y G4: ajustes desde las tres pestañas.
  await fresh();
  for (const tab of ['pokedex', 'juegos', 'progreso']) {
    is(`ajustes desde ${tab}`, await run(`(async () => { await tap('#nav [data-tab=${tab}]'); await tap('#${tab} [data-settings]', 450); const r = ['#export', '#import', '#downloadpack', '#choosepack'].map(s => Boolean($('#sheet ' + s))); return r.concat($('#sheet #pack details').open); })()`), [true, true, true, true, false]);
    is(`ajustes de 44 o más en ${tab}`, await small('#sheet .panel'), []);
    await escape();
    is(`botones de ${tab} de 44 o más`, await small(`#${tab}`), []);
  }
  is('Progreso ya no lleva la copia', await run(`Boolean($('#progreso #export, #progreso #pack'))`), false);
  is('sin clave, se abre «Avanzado»', await run(`(async () => { await tap('#progreso [data-settings]', 450); await tap('#downloadpack'); return [$('#sheet #pack details').open, document.activeElement.id]; })()`), [true, 'key']);
  await escape();
  is('sustituir va marcado como peligro', await run(`(async () => { const d = new DataTransfer(); d.items.add(new File(['{"app":"vitrina","v":1,"own":["1"],"shiny":[],"games":[]}'], 'c.json')); $('#file').files = d.files; $('#file').dispatchEvent(new Event('change')); await wait(400); return [$('#restore').innerText, $('#restore').classList.contains('danger')]; })()`), ['Sustituir mi colección', true]);
  await escape();

  // G2 y G3: anillo a cero sin punto, una lámina por región.
  await fresh({ own: ['1'] });
  await run(`tap('#nav [data-tab=progreso]')`);
  is('anillo a cero sin punto', await run(`['own', 'shiny'].map(k => getComputedStyle($('.ring.' + k + ' .v')).stroke === 'none')`), [false, true]);
  is('una lámina por región y formas plegadas', await run(`[document.querySelectorAll('.plate').length, $('.plate .mosaic').children.length, $('.plate .mosaic .on') !== null, $('.forms').open]`), [9, 151, true, false]);

  // J1-J5.
  await run(`tap('#nav [data-tab=juegos]')`);
  is('tres columnas y carátulas a color', await run(`[new Set([...document.querySelectorAll('.shelf')].flatMap(s => [...s.children].map(c => c.offsetLeft))).size, getComputedStyle($('.game img')).filter.includes('grayscale')]`), [3, false]);
  is('«Tengo» vacío ofrece ver todos', await run(`(async () => { await tap('[data-games=have]'); const b = $('#juegos .empty button').innerText; await tap('#juegos .empty button'); return [b, document.querySelectorAll('.game').length]; })()`), ['Ver todos los juegos', 45]);
  is('quitar un juego se puede deshacer', await run(`(async () => { await tap('[data-game=sword] .tick'); const note = $('#juegos .hero .fine').innerText; await tap('[data-game=sword] .tick'); const a = store().games; await tap('#toast button'); return [note, a, store().games, $('[data-game=sword] .tick').ariaPressed]; })()`), ['+ 2 ediciones gemelas ocultas', [], ['sword'], 'true']);
  is('quitar desde la hoja también', await run(`(async () => { await tap('[data-game=sword] img', 450); await tap('#sheet .quiet'); const a = [store().games, Boolean($('#sheet .wide[data-own]'))]; await tap('#toast button'); const r = [...a, store().games, Boolean($('#sheet .quiet'))]; await tap('#sheet .veil', 400); return r; })()`), [[], true, ['sword'], true]);

  // P6: el aviso de copia se cierra y no tapa casillas.
  await fresh({ own: ['1'], backup: 0, unsaved: true });
  is('aviso de copia bajo la cabecera y cerrable', await run(`(async () => { const n = $('#notice'), a = [n.hidden, n.getBoundingClientRect().bottom <= cellOf('1').getBoundingClientRect().top]; await tap('#notice .close'); return [...a, n.hidden]; })()`), [false, true, true]);
};
