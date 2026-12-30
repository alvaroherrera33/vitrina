// Aviso de copia pendiente y envío a otra app.
module.exports = async ({ run, load, is }) => {
  // El recordatorio ya no es un aviso flotante que tapa casillas, sino una tira cerrable (auditoría P6), y la copia está en Ajustes (G1).
  const notice = `$('#notice').hidden ? '' : $('#notice').innerText`, settings = `await tap('#nav [data-tab=progreso]'); await tap('#progreso [data-settings]');`;
  const DAY = 864e5, open = async state => { await run(`localStorage.clear(); localStorage.vitrina = ${JSON.stringify(JSON.stringify(state))}; 0`); await load(); return run(notice); };
  const share = result => run(`window.sent = null; navigator.canShare = () => true; navigator.share = async d => { sent = d; ${result} }; 0`);
  is('sin nada registrado no avisa', await open({ own: [] }), '');
  is('copia reciente no avisa', await open({ own: ['1'], backup: Date.now() - 3 * DAY, unsaved: true }), '');
  is('copia antigua sin cambios no avisa', await open({ own: ['1'], backup: Date.now() - 40 * DAY, unsaved: false }), '');
  is('copia antigua con cambios avisa', /sin copia/.test(await open({ own: ['1'], backup: Date.now() - 40 * DAY, unsaved: true })));
  is('el aviso lleva a la copia', await run(`(async () => { await tap('#notice [data-settings]', 500); return [up('#sheet'), Boolean($('#sheet #export')), /cambios sin copiar/.test($('#sheet').innerText)]; })()`), [true, true, true]);
  await load();
  is('no repite el mismo día', await run(notice), '');
  is('una colección anterior a esta versión avisa', /sin copia/.test(await open({ v: 1, own: ['1'], shiny: [], games: [], backup: 0 })));
  await share(`throw new DOMException('', 'AbortError')`);
  is('cancelar el envío no cuenta como copia', await run(`(async () => { ${settings} await tap('#share'); return store().backup; })()`), 0);
  await share('');
  is('enviar cuenta como copia', await run(`(async () => { await tap('#sheet .veil', 400); ${settings} await tap('#share'); const f = sent.files[0]; return [f.type, /^vitrina-.*\\.txt$/.test(f.name), JSON.parse(await f.text()), store().unsaved, Date.now() - store().backup < 5000]; })()`),
    ['text/plain', true, { app: 'vitrina', v: 1, own: ['1'], shiny: [], games: [] }, false, true]);
  is('un cambio posterior queda pendiente', await run(`(async () => { await tap('#sheet .veil', 400); await tap('#nav [data-tab=pokedex]'); await mark(['4']); return store().unsaved; })()`));
  is('el .txt enviado se recupera', await run(`(async () => { ${settings} const d = new DataTransfer(); d.items.add(sent.files[0]); $('#file').files = d.files; $('#file').dispatchEvent(new Event('change')); await wait(400); window.before = localStorage.vitrina; await tap('#restore', 500); return store().own; })()`), ['1']);
  is('deshacer la recuperación lo deja todo como estaba, también la fecha', await run(`(async () => { await tap('#toast button'); return localStorage.vitrina === before; })()`));
};
