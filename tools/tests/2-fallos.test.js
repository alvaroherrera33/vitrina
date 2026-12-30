// Un caso por cada fallo corregido.
module.exports = async ({ run, load, is, open, sleep }) => {
  const other = await open();
  await other.load();
  await other.run(`mark(['1'])`);
  await sleep(1500);
  await load();
  await run(`mark(['4'])`);
  is('dos ventanas no se pisan', await run(`store().own`), ['1', '4']);
  await sleep(1200);
  is('la otra ventana se pone al día', await other.run(`document.querySelector('#total').innerText.trim()`), '2 de 1025');
  await other.close();

  is('doble toque en el velo solo cierra la hoja', await run(`(async () => { await tap('[data-tab=juegos]'); await tap('[data-game=red] .tick'); await tap('[data-tab=pokedex]'); cellOf('16').click(); await wait(400); await tap('#where button', 400);
    await tap('#sheet .veil', 90); await tap('#sheet .veil', 400); const r = [up('#sheet'), up('#ficha')]; await tap('#ficha [data-close]', 400); return r; })()`), [false, true]);
  is('reabrir una hoja mientras se cierra', await run(`(async () => { await tap('#openFilters'); await tap('#sheet .veil', 60); await tap('#openFilters', 500); const a = up('#sheet'); await tap('#sheet .veil', 400); return [a, up('#sheet'), history.state.depth]; })()`), [true, false, 0]);
  is('reabrir una ficha mientras se cierra', await run(`(async () => { cellOf('16').click(); await wait(500); await tap('#ficha [data-close]', 40); cellOf('19').click(); await wait(700); const a = [up('#ficha'), $('#info h1').innerText]; await tap('#ficha [data-close]', 400); return [...a, $('#ficha').hidden, history.state.depth]; })()`), [true, 'Rattata', true, 0]);
  is('«Volver» no apila dos ediciones', await run(`(async () => { await tap('#edit'); await tap(cellOf('7')); await tap('#editing [data-close]'); const back = $('#toast button'); await tap('#edit'); const hidden = !$('#toast').classList.contains('show'); back.click(); await wait(200);
    const depth = history.state.depth, n = $('#pickCount').innerText; await tap('#pickNone'); await tap('#editing [data-close]'); return [hidden, depth, n, history.state.depth]; })()`), [true, 1, '1 seleccionado', 0]);
  is('abrir una ficha retira ese aviso', await run(`(async () => { await tap('#edit'); await tap(cellOf('7')); await tap('#editing [data-close]'); const a = $('#toast').classList.contains('show'); cellOf('16').click(); await wait(400); const b = $('#toast').classList.contains('show'); await tap('#ficha [data-close]', 400); return [a, b]; })()`), [true, false]);
  is('estado para lector de pantalla', await run(`(async () => { const a = [cellOf('1').ariaLabel, cellOf('2').ariaLabel, cellOf('1').ariaPressed]; await tap('#edit'); await tap(cellOf('2')); const b = [cellOf('1').ariaPressed, cellOf('2').ariaPressed]; await tap('#pickNone'); await tap('#editing [data-close]'); return [...a, ...b, cellOf('1').ariaPressed]; })()`),
    ['1, Bulbasaur, lo tengo', '2, Ivysaur', null, 'false', 'true', null]);

  await run(`localStorage['vitrina-vista'] = 'model'`);
  await load();
  is('un solo visor 3D al pasar deprisa', await run(`(async () => { let n = 0; const get = HTMLCanvasElement.prototype.getContext, seen = new Set(); HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { if (this.id === 'canvas' && kind === 'webgl2') n++; return get.call(this, kind, ...rest); };
    cellOf('1').click(); for (let i = 0; i < 4; i++) $('#next').click(); await wait(2500); await tap('#ficha [data-close]', 400); return n; })()`), 1);

  await run(`localStorage.vitrina = '{"own":["1"'`);
  await load();
  is('colección ilegible: arranca, avisa y guarda lo que había', await run(`[document.querySelectorAll('#grid .cell').length, $('#toast').innerText.includes('No se ha podido leer'), localStorage['vitrina-rota']]`), [1028, true, '{"own":["1"']);
};
