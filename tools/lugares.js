// Fotos de los escenarios.
//   node tools/lugares.js <carpeta> escena:región[:gen:modelo:metros] …   capturas a 360x740 para revisarlos
//   node tools/lugares.js --fondos                                       img/lugares/<escena>.webp, los fondos de la ficha
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const APP = path.join(__dirname, '..'), H = 8400 + process.pid % 300, D = 9700 + process.pid % 250, wait = ms => new Promise(r => setTimeout(r, ms));
const HOME = { ruta4: 'galar', area2: 'paldea', luminalia: 'kalos', nieve: 'hisui', ruinas: 'sinnoh', dimension: 'kalos', desierto: 'paldea', interior: 'galar' };
const SCENES = 'ruta4 area2 luminalia campo bosque pantano montana nieve desierto costa lago cueva volcan ciudad ruinas interior dimension'.split(' ');
const covers = process.argv[2] === '--fondos', out = covers ? APP + '/img/lugares' : process.argv[2], jobs = covers ? SCENES.map(s => `${s}:${HOME[s] ?? 'kanto'}`) : process.argv.slice(3);
const [width, height] = covers ? [720, 1480] : [360, 740];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const dir = fs.mkdtempSync(os.tmpdir() + '/lugares-'), srv = spawn('python3', ['-I', '-m', 'http.server', H + '', '-b', '127.0.0.1', '-d', APP], { stdio: 'ignore' });
  const chrome = spawn('google-chrome', ['--headless=new', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', `--remote-debugging-port=${D}`, `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  let t; for (let i = 0; i < 50 && !t; i++) { await wait(200); t = await fetch(`http://127.0.0.1:${D}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json()).catch(() => 0); }
  const ws = new WebSocket(t.webSocketDebuggerUrl), q = new Map(); let id = 0; await new Promise(r => ws.onopen = r);
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.method === 'Runtime.exceptionThrown' || m.method === 'Runtime.consoleAPICalled') console.log('AVISO', JSON.stringify(m.params).slice(0, 1200)); q.get(m.id)?.(m.result); };
  const send = (method, params = {}) => new Promise(r => { q.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) console.log('ERROR', r.exceptionDetails.exception?.description?.slice(0, 900)); return r.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: covers ? 1 : 2, mobile: true });
  await send('Page.navigate', { url: `http://127.0.0.1:${H}/manifest.webmanifest` }); await wait(300);
  await js(`document.documentElement.innerHTML = '<head><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#000"><canvas style="position:fixed;inset:0;width:100%;height:100%"></canvas>', 1`);
  await js(`import('/scene.js').then(async m => { window.s = await m.createScene(document.querySelector('canvas'), { manual: true }); window.t = 12; return 1; })`);
  for (const job of jobs) {
    const [scene, region, gen, model, metres = 1] = job.split(':');
    const took = await js(`(async () => { const t0 = performance.now(); await s.show({ scene: '${scene}', region: '${region}' }, { gen: ${gen ?? 1}, model: ${model ? `'${model}'` : null}, height: ${metres}, still: true }); for (let i = 0; i < 20; i++) s.frame(t += 1 / 30); s.sync(); return Math.round(performance.now() - t0); })()`);
    await wait(250);
    const speed = await js(`(() => { const g = s.canvas.getContext('webgl2'), p = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < 10; i++) { s.frame(t += 1 / 30); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); } return Math.round((performance.now() - t0) / 10); })()`);
    const format = covers ? { format: 'webp', quality: 72, clip: { x: 0, y: 380, width: 720, height: 480, scale: 1 } } : { format: 'png' }, name = covers ? scene : [scene, region, model].filter(Boolean).join('-');
    fs.writeFileSync(`${out}/${name}.${format.format}`, Buffer.from((await send('Page.captureScreenshot', format)).data, 'base64'));
    console.log(name, took, 'ms en montarse,', speed, 'ms por fotograma');
  }
  chrome.kill(); srv.kill(); await wait(300); fs.rmSync(dir, { recursive: true, force: true }); process.exit();
})();
