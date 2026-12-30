module.exports = async ({ send, run, load, is }) => {
  await load();
  const name = () => run(`$('#info h1').innerText`);
  const drag = async (selector, dx, dy = 0, ms = 160) => {
    const { x, y } = await run(`(() => { const r = $('${selector}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + Math.min(r.height / 2, 90) }; })()`);
    const touch = (type, k) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * k, y: y + dy * k }] });
    await touch('touchStart', 0);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', i / 8); await run(`wait(${ms / 8})`); }
    await touch('touchEnd');
    await run('wait(600)');
  };
  const look = mode => run(`tap('#as [data-as=${mode}]', 500)`);
  await run(`tap('#grid .cell', 600)`);
  await look('image');
  await drag('#info', 140);
  is('en el primero no hay anterior', await name(), 'Bulbasaur'); // «Ocasión especial» ya no abre la lista.
  await run(`(async () => { await tap('#ficha [data-close]', 500); cellOf('1').click(); await wait(600); })()`);
  await drag('#info', -140);
  is('a la izquierda, siguiente', await name(), 'Ivysaur');
  await drag('#canvas', -140);
  is('también sobre la imagen', await name(), 'Venusaur');
  await drag('.variants', -140);
  is('las formas se mueven sin cambiar de Pokémon', await name(), 'Venusaur');
  await drag('#info', 140);
  is('a la derecha, anterior', await name(), 'Ivysaur');
  await drag('#info', -40, 0, 800);
  is('un roce corto y lento no cambia', await name(), 'Ivysaur');
  await drag('#info', -30, -200);
  is('bajar por la ficha no cambia', [await name(), await run(`ficha.scrollTop > 50`)], ['Ivysaur', true]);
  await run(`ficha.scrollTop = 0; ficha.classList.add('live')`);
  await drag('#canvas', -140);
  is('sobre el 3D no cambia', await name(), 'Ivysaur');
  is('todo queda en su sitio', await run(`[$('#info'), $('#poster'), $('#canvas')].map(e => e.style.translate + Math.round(e.getBoundingClientRect().x)).concat(ficha.scrollLeft)`), ['0', '0', '0', 0]);
};
