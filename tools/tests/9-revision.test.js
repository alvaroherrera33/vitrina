// Lo acordado en la revisión de diseño: un bloque por punto.
module.exports = async ({ run, load, is, send, sleep }) => {
  const start = async store => { await run(`history.replaceState(null, ''); localStorage.clear(); localStorage.vitrina = ${JSON.stringify(JSON.stringify(store))}; 0`); await load(); };
  const back = async () => {
    await run('setTimeout(() => history.back()); 0');
    await sleep(400);
    const inside = await run('Boolean(window.$)').catch(() => false);
    if (!inside) await load();
    return inside;
  };
  const place = () => run(`[document.body.dataset.tab, Math.round(scrollY), history.state.depth]`);
  const hit = selector => run(`(() => { const r = $('${selector}').getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return Boolean(at?.closest('${selector}')); })()`);

  await run('localStorage.clear()');
  await load();
  await run(`mark(['1'])`);
  await load();
  is('el primer día no se pide una copia', await run(`$('#notice').hidden`));

  await start({ own: ['1', '4', '7'], backup: Date.now() });

  await run(`tap(cellOf('6'), 700)`);
  await run(`$('#ficha').scrollTo(0, 1e5); wait(300)`);
  is('se puede salir de una ficha desde abajo', await hit('#ficha .back'));
  is('la imagen que no carga no se ve', await run(`(() => { const broken = [...document.images].filter(i => i.complete && i.src && !i.naturalWidth); return [broken.length > 0, broken.filter(i => !i.hidden && getComputedStyle(i).visibility === 'visible').length]; })()`), [true, 0]);
  is('y vuelve cuando carga', await run(`(async () => { const i = $('#ficha img.gone'); if (!i) return; i.src = document.querySelector('link[rel~=icon], link[rel=apple-touch-icon]').href; await wait(400); return getComputedStyle(i).visibility; })()`), 'visible');
  await back();

  const total = `$('.region[data-region="1"] [data-fold] span').innerText`;
  is('la cifra de una generación no cambia al filtrar', await run(`(async () => { const all = ${total}, seen = [all]; for (const s of ['have', 'miss', 'all']) { await tap('[data-status=' + s + ']'); seen.push(${total}); } return seen; })()`), Array(4).fill('3/151'));

  await run(`tap(cellOf('4'), 700)`);
  await run(`tap('#have')`);
  await back();
  is('«Deshacer» sigue al cerrar la ficha', await run(`[store().own, $('#toast').classList.contains('show')]`), [['1', '7'], true]);
  await sleep(6200);
  is('y se va a los seis segundos', await run(`$('#toast').classList.contains('show')`), false);

  await run(`tap('[data-tab=juegos]')`);
  await run(`tap('[data-game=platinum] .tick')`);
  is('un doble toque en un juego no alcanza a otro', await run(`(async () => { const tick = $('[data-game=pearl] .tick'); tick.scrollIntoView({ block: 'center', behavior: 'instant' }); const { x, y, width, height } = tick.getBoundingClientRect();
    for (let i = 0; i < 2; i++) await tap(document.elementFromPoint(x + width / 2, y + height / 2).closest('button'), 80); return store().games; })()`), ['platinum']);

  // Atrás
  await start({ own: ['1'], games: ['platinum'], backup: Date.now() });
  await run(`scrollTo(0, 900); wait(100)`);
  await run(`tap('[data-tab=juegos]')`);
  await run(`$('[data-game=platinum]').scrollIntoView({ block: 'center', behavior: 'instant' }); wait(100)`);
  const shelf = await place();
  await run(`tap('[data-game=platinum] .box', 500)`);
  await run(`tap('[data-see=miss]', 500)`);
  is('«Ver los que faltan» empieza arriba', [shelf[1] > 0, ...await place()], [true, 'pokedex', 0, 0]);
  await run(`tap('#grid .cell', 600)`);
  await back();
  is('Atrás cierra primero la ficha', [await run(`up('#ficha')`), ...await place()], [false, 'pokedex', 0, 0]);
  await back();
  is('Atrás vuelve al juego, a la misma altura', await place(), shelf);
  is('Atrás desde una pestaña va a Pokédex', [await back(), (await place())[0]], [true, 'pokedex']);

  await run(`tap('[data-tab=juegos]')`);
  await run(`tap('[data-tab=progreso]')`);
  await run(`$('#progreso details').open = true; $('#progreso [data-forms]').scrollIntoView({ block: 'center', behavior: 'instant' }); wait(100)`);
  const progress = await place();
  await run(`tap('#progreso [data-forms]', 500)`);
  await back();
  is('Atrás vuelve a Progreso con el desplegable abierto', [await run(`$('#progreso details')?.open`), ...await place()], [true, ...progress]);
  await run(`tap('[data-tab=progreso]')`);
  await run(`tap('#progreso [data-region="1"]', 500)`);
  await run(`tap(cellOf('4'), 600)`);
  await load();
  is('recargar con una ficha abierta la cierra', [await run(`up('#ficha')`), ...await place()], [false, 'pokedex', 0, 0]);
  await back();
  is('y Atrás sigue llevando a Progreso', (await place())[0], 'progreso');
  await back();

  const { currentIndex } = await send('Page.getNavigationHistory');
  await run(`(async () => { for (const tab of ['juegos', 'progreso', 'pokedex', 'progreso', 'juegos', 'pokedex']) await tap('#nav [data-tab=' + tab + ']', 30); await wait(400); })()`);
  is('cambiar de pestaña no deja entradas muertas', [(await place())[0], (await send('Page.getNavigationHistory')).currentIndex - currentIndex], ['pokedex', 0]);

  await run(`(async () => { await tap('#edit'); await tap(cellOf('7')); await tap('#nav [data-tab=juegos]', 400); })()`);
  is('salir de Editar con marcas avisa', [...await place(), await run(`$('#toast').innerText.includes('sin guardar')`)], ['juegos', 0, 0, true]);
  await run(`tap('#toast button', 400)`);
  is('«Seguir» vuelve a Editar con lo marcado', [...await place(), await run(`$('#pickCount').innerText`)], ['pokedex', 0, 1, '1 seleccionado']);
  await back();
  await back();
  is('y Atrás, a Juegos', (await place())[0], 'juegos');

  await start({ own: ['1'], backup: Date.now() });
  await run(`tap('[data-status=miss]')`);
  await run(`cellOf('60').scrollIntoView({ block: 'center', behavior: 'instant' }); wait(100)`);
  const list = () => run(`[$('#status [aria-pressed=true]').dataset.status, $('#tokens').innerText.trim(), Math.round(scrollY), history.state.depth]`), before = await list();
  await run(`tap(cellOf('60'), 800)`);
  await run(`tap('#where [data-game=platinum]', 500)`);
  await run(`$('[data-see=all]').click(); tap('[data-see=all]', 500)`);
  is('desde una ficha, «Ver todos» filtra la Pokédex', await list(), ['all', 'Platino', 0, 0]);
  is('y Atrás la deja como estaba', [before[2] > 0, await back(), ...await list()], [true, true, ...before]);
  await run(`tap(cellOf('60'), 800)`);
  await run(`(async () => { for (let i = 0; i < 2; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(500); })()`).catch(() => {});
  is('dos Escape seguidos cierran la ficha sin salir', await run(`[up('#ficha'), history.state.depth]`).catch(() => load()), [false, 0]);

  await load();
  is('repintar Ajustes mientras carga no da error', await run(`(async () => { let error = ''; addEventListener('unhandledrejection', e => { error = e.reason.message; }); await tap('[data-settings]', 0); $('#sheet .panel').innerHTML = ''; await wait(500); return error; })()`), '');
  await load();
  await run(`tap('[data-settings]', 500)`);
  await run(`tap('#downloadpack', 400)`);
  is('descargar sin clave lo explica junto al campo', await run(`[document.activeElement.id, $('#keyhelp')?.classList.contains('fail'), $('#toast').classList.contains('show')]`), ['key', true, false]);

  await load();
  is('una hoja se abre desde arriba aunque la última se cerrase bajada', await run(`(async () => { const seen = []; for (let i = 0; i < 2; i++) { await tap('#openFilters', 400); seen.push(panel.scrollTop); panel.scrollTop = 200; seen.push(panel.scrollTop > 0); await tap('#sheet .veil', 500); } return seen; })()`.replaceAll('panel.', `$('#sheet .panel').`)), [0, true, 0, true]);

  await start({ own: ['1'], backup: Date.now() });
  await run(`tap('#nav [data-tab=juegos]', 500)`);
  await run(`tap('#juegos [data-game]', 500)`);
  is('un segundo toque en «Ver los que faltan» no cambia de pestaña', await run(`(async () => { const tab = () => document.body.dataset.tab; await tap('[data-see=miss]', 250); await tap('#nav [data-tab=progreso]', 500); const first = tab(); await tap('#nav [data-tab=progreso]', 500); return [first, tab()]; })()`), ['pokedex', 'progreso']);
};
