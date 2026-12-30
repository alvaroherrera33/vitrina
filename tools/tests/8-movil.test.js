module.exports = async ({ send, run, load, is }) => {
  const name = () => run(`$('#info h1').innerText`);
  const touch = (type, ...p) => send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
  const swipe = async (x, y, dx, dy = 0, ms = 120, rest = 600) => {
    await touch('touchStart', [x, y]);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [x + dx * i / 6, y + dy * i / 6]); await run(`wait(${ms / 6})`); }
    await touch('touchEnd'); await run(`wait(${rest})`);
  };
  const still = () => run(`[$('#info'), $('#poster'), $('#canvas')].every(e => !e.style.translate && Math.abs(e.getBoundingClientRect().x - ficha.getBoundingClientRect().x) < 1) && ficha.scrollLeft === 0`);
  const go = async (k, as) => { await run(`(async () => { if (up('#ficha')) await tap('#ficha [data-close]', 500); cellOf('${k}').click(); await wait(700); await tap('#as [data-as=${as}]', 400); })()`); };
  for (const [w, h, label] of [[320, 568, 'pequeño'], [360, 740, 'medio'], [430, 932, 'grande'], [740, 360, 'tumbado']]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await load();
    await go('4', 'image');
    const cx = w / 2, y = Math.min(h * .72, h - 90);
    await swipe(cx + 60, y, -120); is(`${label}: siguiente`, await name(), 'Charmeleon');
    await swipe(cx - 60, y, 120); is(`${label}: anterior`, await name(), 'Charmander');
    await swipe(cx + 30, y, -60, 0, 60); is(`${label}: gesto corto y rápido`, await name(), 'Charmeleon');
    await swipe(cx + 60, y, -120, 50); is(`${label}: algo en diagonal`, await name(), 'Charizard');
    is(`${label}: en su sitio`, await still());
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  await load();
  await go('4', 'image');
  for (let i = 0; i < 5; i++) await swipe(240, 400, -120, 0, 60, 0); // A la altura del nombre: más abajo Charizard tiene sus formas.
  await run('wait(900)'); is('cinco seguidos sin esperar', await name(), 'Blastoise');
  is('en su sitio tras cinco', await still());
  await go('4', 'image');
  await swipe(240, 470, -120, 0, 60, 0); await touch('touchStart', [240, 470]); await run('wait(300)');
  for (const x of [200, 160, 120]) await touch('touchMove', [x, 470]); await touch('touchEnd'); await run('wait(600)');
  is('dedo apoyado mientras cambia', [await name(), await still()], ['Charizard', true]);
  await go('4', 'image');
  await touch('touchStart', [240, 540]); await touch('touchMove', [200, 540]); await touch('touchMove', [150, 540]); await touch('touchCancel'); await run('wait(400)');
  is('gesto cortado por el sistema', [await name(), await still()], ['Charmander', true]);
  await touch('touchStart', [240, 540]); await touch('touchMove', [150, 540]); await touch('touchMove', [238, 540]); await run('wait(200)'); await touch('touchEnd'); await run('wait(400)');
  is('ir y arrepentirse', [await name(), await still()], ['Charmander', true]);
  await touch('touchStart', [240, 540]); await touch('touchStart', [240, 540], [100, 600]); await touch('touchMove', [240, 540], [40, 600]); await touch('touchEnd'); await run('wait(400)');
  is('segundo dedo', [await name(), await still()], ['Charmander', true]);
  // Empezar sobre un botón de la evolución: deslizar no lo pulsa; tocar sí.
  const at = async s => run(`(() => { const e = $('${s}'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await go('4', 'image'); let [bx, by] = await at('.tree [data-open="6"]'); await swipe(bx, by, 130); is('sobre un botón, desliza sin pulsarlo', await name(), 'Venusaur');
  await go('4', 'image'); [bx, by] = await at('.tree [data-open="6"]'); await touch('touchStart', [bx, by]); await touch('touchEnd'); await run('wait(500)'); is('tocar el botón sigue abriendo', await name(), 'Charizard');
  await go('4', 'image'); await run(`ficha.scrollTop = 300; 0`); await swipe(240, 400, -120); is('con la ficha bajada', [await name(), await run('ficha.scrollTop')], ['Charmeleon', 0]);
  // Cerrar a mitad de la animación.
  await go('4', 'image'); await swipe(240, 540, -120, 0, 60, 0); await run(`tap('#ficha [data-close]', 900)`); is('cerrar en plena animación', await run(`[up('#ficha'), document.body.classList.contains('locked')]`), [false, false]);
  await go('4', 'image'); is('y vuelve a abrir bien', [await name(), await still()], ['Charmander', true]);
  await run(`tap('#look', 300)`); await swipe(240, 540, -120); is('mantiene shiny', [await name(), await run(`$('#look').getAttribute('aria-pressed')`)], ['Charmeleon', 'true']);
  await run(`tap('#ficha [data-close]', 400)`);
  // El último es el último especial: «Ocasión especial» va al final de la lista.
  await go('musgorlax', 'image'); await swipe(240, 540, -120); is('en el último hace tope', [await name(), await still()], ['Musgorlax', true]);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await go('4', 'image'); await swipe(240, 540, -120); is('con animaciones reducidas', [await name(), await still()], ['Charmeleon', true]); await send('Emulation.setEmulatedMedia', { features: [] });
  await send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await go('4', 'image'); await swipe(240, 540, -120, 0, 120, 1500); is('móvil seis veces más lento', [await name(), await still()], ['Charmeleon', true]); await send('Emulation.setCPUThrottlingRate', { rate: 1 });
};
