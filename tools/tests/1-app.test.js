module.exports = async ({ send, run, load, is }) => {
  const total = () => run(`$('#total').innerText.trim()`);
  is('rejilla completa', await run(`document.querySelectorAll('#grid .cell').length`), 1028);
  is('nada de scroll lateral', await run(`document.documentElement.scrollWidth <= 360`));

  await run(`mark(['1', '4'])`);
  is('registrar', await run(`store().own`), ['1', '4']);
  is('contador', await total(), '2 de 1025');
  await run(`mark(['7'], 'shiny')`);
  is('shiny registra también el normal', await run(`[store().own.includes('7'), store().shiny]`), [true, ['7']]);
  is('deshacer', await run(`(async () => { await tap('#edit'); cellOf('10').click(); await tap('[data-apply=own]'); const a = store().own.includes('10'); await tap('#undo'); await tap('#editing [data-close]'); return [a, store().own.includes('10')]; })()`), [true, false]);
  is('ver no cambia la colección', await run(`(async () => { const a = localStorage.vitrina; cellOf('25').click(); await wait(400); await tap('#ficha [data-close]', 400); return a === localStorage.vitrina && $('#ficha').hidden; })()`));

  is('lista de números y nombres', await run(`(async () => { await tap('#edit'); await tap('#pickBatches'); $('#listText').value = '1-3, Pikachu, nadie'; await tap('#listAdd'); const r = [$('#batchCount').innerText, $('#listText').value];
    await tap('#batchNone'); await tap('#sheet .actions [data-close]', 400); await tap('#editing [data-close]'); return r; })()`), ['4 seleccionados', 'nadie']);
  const search = text => run(`(async () => { $('#q').value = '${text}'; $('#q').dispatchEvent(new Event('input')); await wait(250); return [...document.querySelectorAll('#grid .cell')].map(c => c.dataset.k); })()`);
  is('buscar por nombre', await search('mewt'), ['150']);
  is('buscar por número', (await search('0150'))[0], '150');
  await search('');

  const filter = (k, v) => run(`(async () => { await tap('#openFilters'); await tap('#sheet [data-set=${k}][data-v="${v}"]'); await tap('#sheet .actions [data-close]', 400); return [document.querySelectorAll('#grid .cell').length, [...document.querySelectorAll('#grid .region')].map(r => r.dataset.region)]; })()`);
  is('filtro por generación', await filter('region', 2), [100, ['2']]);
  await run(`tap('[data-drop=region]')`);
  is('formas', (await filter('section', 'forms'))[0], 348);
  is('flechas dentro de un filtro', await run(`(async () => { await tap('#grid .cell', 500); const a = $('#prev').disabled; await tap('#next'); const b = $('#prev').disabled; await tap('#ficha [data-close]', 400); return [a, b]; })()`), [true, false]);
  await run(`tap('[data-drop=section]')`);

  is('la pareja del juego se oculta al salir de la pestaña, y solo entonces se dice', await run(`(async () => { const seen = () => [document.querySelectorAll('.game').length, $('#juegos').innerText.match(/No se ven .*/)?.[0] ?? '']; await tap('[data-tab=juegos]'); const a = seen(); await tap('[data-game=sword] .tick'); const b = seen(); await tap('[data-tab=progreso]'); await tap('[data-tab=juegos]'); return [...a, ...b, ...seen(), Boolean($('[data-game=shield]'))]; })()`), [45, '', 45, '', 43, 'No se ven 2 ediciones: son pareja de otras que ya tienes.', false]);
  is('hoja de juego, ficha y vuelta', await run(`(async () => { await tap('[data-game=sword] img'); const a = up('#sheet'); await tap('#sheet [data-open]', 400); const b = up('#ficha'); await tap('#ficha [data-close]', 400); const c = up('#sheet'); await tap('#sheet .veil', 400); return [a, b, c, up('#sheet')]; })()`), [true, true, true, false]);
  is('progreso', await run(`(async () => { await tap('[data-tab=progreso]'); return $('.ring.own').innerText.replace(/\\s+/g, ' ').trim(); })()`), '3 de 1025 Tengo');

  is('copia y recuperación', await run(`(async () => {
    const before = store(); let blob; const original = URL.createObjectURL; URL.createObjectURL = b => (blob = b, original.call(URL, b)); HTMLAnchorElement.prototype.click = () => {};
    await tap('#progreso [data-settings]'); await tap('#export'); const text = await blob.text(); URL.createObjectURL = original; await tap('#sheet .veil', 400); // La copia vive en Ajustes (G1).
    await tap('[data-tab=pokedex]'); await mark(['100']); await tap('[data-tab=progreso]');
    const files = new DataTransfer(); files.items.add(new File([text], 'c.json')); $('#file').files = files.files; $('#file').dispatchEvent(new Event('change')); await wait(300); await tap('#restore', 400);
    const now = store(); return ['own', 'shiny', 'games'].every(k => JSON.stringify(now[k]) === JSON.stringify(before[k])); })()`));
  await run(`tap('[data-tab=pokedex]')`);
  await load();
  is('se conserva al recargar', await total(), '3 de 1025');
  await require('./auditoria')({ send, run, load, is });
};
