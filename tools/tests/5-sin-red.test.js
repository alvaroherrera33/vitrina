// El service worker guarda la app: tiene que abrirse con el servidor apagado. Va la última porque lo apaga.
module.exports = async ({ run, load, is, sleep, server }) => {
  is('service worker activo', await run(`navigator.serviceWorker.ready.then(r => Boolean(r.active))`));
  await load();
  await run(`mark(['1'])`);
  server.kill();
  await sleep(500);
  await load();
  is('abre sin red', await run(`[document.querySelectorAll('#grid .cell').length, $('#total').innerText.trim()]`), [1026, '1 de 1025']);
  is('ficha con textos sin red', await run(`(async () => { cellOf('25').click(); await wait(700); return $('#flavor').innerText.length > 20; })()`));
};
module.exports.options = { bypass: false };
module.exports.localOnly = true;
