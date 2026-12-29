// Pruebas de la app en Chrome sin ventana, sin salir a Internet.
// Uso: node tools/tests/run.js [número de bloque] [dirección]
// Sin número pasa todos los bloques, de cuatro en cuatro; con dirección prueba esa web publicada, con red.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), args = process.argv.slice(2);
const remote = args.find(a => a.startsWith('http')), only = args.find(a => /^\d$/.test(a));
const suites = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js') && f.startsWith(only ?? '')).sort();
if (!only) {
  const queue = [...suites], codes = [];
  const next = () => queue.length && new Promise(done => spawn(process.execPath, [__filename, queue.shift()[0], ...args], { stdio: 'inherit' }).on('exit', done)).then(code => { codes.push(code); return next(); });
  Promise.all([next(), next(), next(), next()]).then(() => process.exit(codes.some(c => c !== 0) ? 1 : 0)); // Más Chrome a la vez dan fallos de tiempo.
  return;
}
const PORT = 8137 + +only, DEBUG = 9337 + +only, URL_APP = remote ?? `http://127.0.0.1:${PORT}/`;
const sleep = ms => new Promise(done => setTimeout(done, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'vitrina-'));
const server = remote ? null : spawn('python3', ['-I', '-m', 'http.server', PORT, '-b', '127.0.0.1', '-d', ROOT], { stdio: 'ignore' });
const chrome = spawn('google-chrome', ['--headless=new', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`,
  ...(remote ? [] : ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']), 'about:blank'], { stdio: 'ignore' });

async function open({ bypass = true } = {}) {
  const target = await (await fetch(`http://127.0.0.1:${DEBUG}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(), errors = [];
  await new Promise(done => { socket.onopen = done; });
  let id = 0;
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    waiting.get(m.id)?.(m.result);
  };
  const send = (method, params = {}) => new Promise(done => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });
  const run = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  await send('Page.enable'); await send('Page.bringToFront'); await send('Runtime.enable'); await send('Network.enable');
  await send('Network.setBypassServiceWorker', { bypass });
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
  const load = async () => {
    await send('Page.navigate', { url: URL_APP });
    await send('Page.bringToFront'); // En segundo plano Chrome no pinta ni procesa los toques.
    for (let i = 0; i < 80 && !await run('Boolean(document.querySelector("#grid .cell"))').catch(() => false); i++) await sleep(100);
    await run(`window.$ = s => document.querySelector(s); window.wait = ms => new Promise(r => setTimeout(r, ms));
      window.tap = async (s, ms = 260) => { (typeof s === 'string' ? $(s) : s).click(); await wait(ms); };
      window.store = () => JSON.parse(localStorage.vitrina ?? '{}');
      window.cellOf = k => $('#grid [data-k="' + k + '"]'); window.up = s => !$(s).hidden && !$(s).classList.contains('out');
      window.mark = async (keys, action = 'own') => { await tap('#edit'); for (const k of keys) cellOf(k).click(); await tap('[data-apply=' + action + ']'); await tap('#editing [data-close]'); }; 0`);
  };
  return { send, run, load, errors, close: () => send('Page.close') };
}

let failed = 0, passed = 0;
const is = (name, got, want = true) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? passed++ : failed++;
  if (!ok) console.log('FALLO', name, '\n  sale  ', JSON.stringify(got), '\n  espera', JSON.stringify(want));
};
(async () => {
  // Se espera a la pestaña inicial de Chrome: si llega después, deja la de la prueba en segundo plano.
  for (let i = 0; i < 50 && !await fetch(`http://127.0.0.1:${DEBUG}/json`).then(r => r.json()).then(l => l.some(t => t.type === 'page')).catch(() => 0); i++) await sleep(200);
  for (const file of suites) {
    const tests = require(path.join(__dirname, file));
    if (remote && tests.localOnly) continue;
    const page = await open(tests.options);
    try {
      await page.load();
      await page.run('localStorage.clear()');
      await page.load();
      await tests({ ...page, is, sleep, open, server, root: ROOT, remote });
    } catch (e) { failed++; console.log('FALLO', file, e.message); }
    is(`${file}: sin errores de JavaScript`, page.errors, []);
    await page.close();
  }
  console.log(`${suites[0]}: ${passed} bien, ${failed} mal`);
  chrome.kill(); server?.kill();
  await sleep(500);
  fs.rmSync(profile, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
})();
