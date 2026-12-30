module.exports = async ({ run, load, is }) => {
  // Antes iba la primera; la auditoría (P1) la manda al final para que Kanto se vea sin desplazar.
  is('sección propia, la última', await run(`[...document.querySelectorAll('#grid .region')].slice(-2).map(r => [r.dataset.region, r.querySelectorAll('.cell').length])`), [['9', 120], ['special', 3]]);
  is('ficha', await run(`(async () => { cellOf('palidachu').click(); await wait(600); for (let i = 0; i < 100 && !$('#body dd'); i++) await wait(50); const hidden = s => $(s).hidden || $(s).previousElementSibling?.hidden; return { nombre: $('#info h1').innerText, tipo: $('#types').innerText.trim().toLowerCase(), medidas: [...document.querySelectorAll('#body dd')].map(d => d.innerText),
    donde: $('#where').innerText, sin3d: $('#as [data-as=model]').disabled, sinGrito: $('#cry').hidden, sinShiny: $('#look').hidden && $('#haveShiny').hidden, sinStats: hidden('#stats'), sinCuriosidades: hidden('#facts'), anterior: $('#prev').disabled }; })()`),
    { nombre: 'Palidachu', tipo: 'eléctrico', medidas: ['0,4 m', '6 kg'], donde: 'Pokémon Pokopia', sin3d: true, sinGrito: true, sinShiny: true, sinStats: true, sinCuriosidades: true, anterior: false }); // Al ir al final, detrás de Pecharunt, ya tiene anterior.
  is('flechas a los demás y vuelta', await run(`(async () => { await tap('#next', 400); const a = [$('#info h1').innerText, $('#cry').hidden, $('#stats').previousElementSibling.hidden]; await tap('#prev', 400); const b = $('#info h1').innerText; await tap('#ficha [data-close]', 400); return [...a, b]; })()`), ['Maestro Smeargle', true, true, 'Palidachu']);
  await run(`mark(['palidachu'])`);
  is('se registra sin contar en la Pokédex ni marcar a Pikachu', await run(`[store().own, $('#total').innerText.trim(), $('[data-region=special] h2 span').innerText]`), [['palidachu'], '0 de 1025', '1/3']);
  await run(`mark(['palidachu'], 'shiny')`);
  is('no tiene shiny', await run(`store().shiny`), []);
  await load();
  is('se conserva al recargar', await run(`cellOf('palidachu').classList.contains('on')`));
  is('quitarlo no toca otras formas', await run(`(async () => { localStorage.vitrina = JSON.stringify({ own: ['25', 'pikachu-female', 'palidachu'] }); return 1; })()`), 1);
  await load();
  await run(`mark(['palidachu'], 'drop')`);
  is('quitado solo él', await run(`store().own`), ['25', 'pikachu-female']);
  is('búsqueda', await run(`(async () => { $('#q').value = 'palida'; $('#q').dispatchEvent(new Event('input')); await wait(250); return [...document.querySelectorAll('#grid .cell')].map(c => c.dataset.k); })()`), ['palidachu']);
  is('juego Pokopia', await run(`(async () => { await tap('#nav [data-tab=juegos]'); await tap('[data-game=pokopia] .tick'); const c = $('[data-game=pokopia]').innerText; await tap('[data-game=pokopia] b', 400); const r = [/0 de 3/.test(c), store().games, document.querySelectorAll('#sheet .strip button').length];
    await tap('#sheet [data-open=musgorlax]', 600); r.push($('#info h1').innerText, $('#where').innerText, $('#as [data-as=model]').disabled); await tap('#ficha [data-close]', 400); await tap('#sheet [data-see=miss]', 500); return [...r, [...document.querySelectorAll('#grid .cell')].map(c => c.dataset.k)]; })()`),
    [true, ['pokopia'], 3, 'Musgorlax', 'Pokémon Pokopia', true, ['palidachu', 'maestro-smeargle', 'musgorlax']]);
  await run(`tap('[data-drop=game]')`); await run(`tap('[data-status=all]')`);
  is('no sale en shiny', await run(`(async () => { $('#q').value = ''; $('#q').dispatchEvent(new Event('input')); await wait(250); await tap('[data-mode=shiny]'); const r = Boolean(cellOf('palidachu')); await tap('[data-mode=own]'); return r; })()`), false);
};
