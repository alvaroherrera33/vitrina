const $ = s => document.querySelector(s);
const SPRITES = 'sprites/pokemon/other/home/';
const CDN = `cdn.jsdelivr.net/gh/PokeAPI/sprites@master/${SPRITES}`, RAW = `https://raw.githubusercontent.com/PokeAPI/sprites/master/${SPRITES}`;
const REGIONS = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Teselia', 'Kalos', 'Alola', 'Galar', 'Paldea'];
const TYPES = {
  1: ['Normal', '#9a9da1'], 2: ['Lucha', '#e0506a'], 3: ['Volador', '#84a4e0'], 4: ['Veneno', '#ad5fc7'], 5: ['Tierra', '#d6804c'], 6: ['Roca', '#bfae7c'],
  7: ['Bicho', '#8fb92f'], 8: ['Fantasma', '#5f6fbc'], 9: ['Acero', '#5b93a5'], 10: ['Fuego', '#fb9a4b'], 11: ['Agua', '#4f95dc'], 12: ['Planta', '#58b85c'],
  13: ['Eléctrico', '#e9c02c'], 14: ['Psíquico', '#f5777a'], 15: ['Hielo', '#67c9bb'], 16: ['Dragón', '#2f78c6'], 17: ['Siniestro', '#646071'], 18: ['Hada', '#e88ae2'],
};
const GROUPS = {
  alola: 'Formas de Alola', galar: 'Formas de Galar', hisui: 'Formas de Hisui', paldea: 'Formas de Paldea', other: 'Otras formas', female: 'Hembras distintas',
  unown: 'Unown', vivillon: 'Vivillon', flabebe: 'Flabébé', floette: 'Floette', florges: 'Florges', furfrou: 'Furfrou', minior: 'Minior', alcremie: 'Alcremie',
  arceus: 'Arceus', silvally: 'Silvally',
};
const STATUS = { all: 'Todos', have: 'Tengo', miss: 'Me faltan', here: 'En mis juegos' };
const STATS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad'];
const icon = id => `<svg><use href="#i-${id}"/></svg>`;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const num = n => String(n).padStart(4, '0');
function thumb(img, shiny, width = 210) {
  const file = `${shiny ? 'shiny/' : ''}${img}.png`;
  return `https://wsrv.nl/?url=${CDN}${file}&w=${width}&output=webp&q=90&default=${encodeURIComponent(RAW + file)}`;
}
const cover = g => {
  const url = encodeURIComponent(g.cover);
  return `https://wsrv.nl/?url=${url}&w=360&output=webp&q=88&default=${url}`;
};
const pokemonId = img => +img.match(/\d+/)[0];
const cry = img => `https://cdn.jsdelivr.net/gh/PokeAPI/cries@b3a9044bb839b5e3152aaa536c7b463a0fcf0140/cries/pokemon/latest/${pokemonId(img)}.ogg`;
const picture = (img, shiny, width) => `<img src="${thumb(img, shiny, width)}" loading="lazy" decoding="async" alt="" draggable="false">`;

// Si el reductor de imágenes falla, se usa el original.
document.addEventListener('error', ({ target }) => {
  const original = target.tagName === 'IMG' && target.src.startsWith('https://wsrv.nl/') && new URL(target.src).searchParams.get('default');
  if (original) target.src = original;
}, true);

// ---------- Datos ----------
const data = await fetch('data/dex.json').then(r => r.json());
const species = data.dex.map(([name, types, gen, model, , label], i) => ({ key: String(i + 1), id: i + 1, name, types, gen, model, label, img: String(i + 1) }));
const forms = data.forms.map(([key, id, label, group, img, model, types, noShiny]) =>
  ({ key, id, name: species[id - 1].name, label, group, img, model, types, noShiny, gen: species[id - 1].gen, form: true }));
const entries = new Map([...species, ...forms].map(e => [e.key, e]));
const formsOf = Map.groupBy(forms, f => f.id);
const games = data.games.map(([id, name, gen, console, color, of, cover, dex, extra]) =>
  ({ id, name, gen, console, color: `#${color}`, of, cover, keys: new Set([...dex.map(String), ...extra.map(i => forms[i].key)]) }));
const gameById = new Map(games.map(g => [g.id, g]));
const children = Map.groupBy(Object.entries(data.evo), ([, [from]]) => from);
let texts;
const loadTexts = () => texts ??= fetch('data/text.json').then(r => r.json()).catch(e => { texts = null; throw e; });

// ---------- Colección ----------
const STORE = 'vitrina';
const KINDS = ['own', 'shiny', 'games'];
const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
const have = Object.fromEntries(KINDS.map(k => [k, new Set(saved[k])]));
let lastBackup = saved.backup ?? 0;
const undoStack = [];
const snapshot = () => ({ own: [...have.own], shiny: [...have.shiny] });
const save = () => localStorage.setItem(STORE, JSON.stringify({ v: 1, ...Object.fromEntries(KINDS.map(k => [k, [...have[k]]])), backup: lastBackup }));
const remember = () => { undoStack.push(snapshot()); if (undoStack.length > 50) undoStack.shift(); };

function setMark(kind, key, on) {
  const { form, id, noShiny } = entries.get(key);
  if (kind === 'shiny' && noShiny) return;
  if (!on) {
    have[kind].delete(key);
    if (kind === 'own') have.shiny.delete(key);
    return;
  }
  for (const k of form ? [key, String(id)] : [key]) {
    have.own.add(k);
    if (kind === 'shiny') have.shiny.add(k);
  }
}
const count = (list, kind) => list.reduce((n, e) => n + have[kind].has(e.key), 0);
const myGames = () => games.filter(g => have.games.has(g.id));
const reachable = () => new Set(myGames().flatMap(g => [...g.keys]));

// ---------- Rejilla ----------
const ui = { tab: 'cajas', mode: 'own', section: 'species', status: 'all', region: 0, type: 0, game: '', q: '', games: 'all' };
let shown = [];
const FOLDS = 'vitrina-plegadas';
const folds = new Set(JSON.parse(localStorage.getItem(FOLDS) ?? '[]'));
const searching = () => Boolean(ui.q || ui.region || ui.type || ui.game);

function matches() {
  const q = plain(ui.q.trim()), number = /^\d+$/.test(q) && String(+q);
  const mine = ui.status === 'here' && reachable(), game = gameById.get(ui.game);
  return (ui.section === 'species' ? species : forms).filter(e => {
    const got = have[ui.mode].has(e.key);
    return (ui.status === 'all' || (ui.status === 'have' ? got : !got))
      && (!mine || mine.has(e.key)) && (!game || game.keys.has(e.key))
      && (!ui.region || e.gen === ui.region) && (!ui.type || e.types.includes(ui.type))
      && !(ui.mode === 'shiny' && e.noShiny)
      && (!q || (number ? String(e.id).startsWith(number) : plain(`${e.name} ${e.form ? e.label : ''}`).includes(q)));
  });
}

const cell = e => `<button class="cell${stateClass(e)}" data-k="${e.key}" aria-label="${e.name}${e.form ? `, ${e.label}` : ''}">${picture(e.img, ui.mode === 'shiny')}<i>${num(e.id)}</i></button>`;
const stateClass = e => (have[ui.mode].has(e.key) ? ' on' : '') + (ui.mode === 'own' && have.shiny.has(e.key) ? ' star' : '');

function renderGrid() {
  shown = matches();
  const bySection = Map.groupBy(shown, e => e.form ? e.group : e.gen);
  const order = ui.section === 'species' ? REGIONS.map((name, i) => [i + 1, name]) : Object.entries(GROUPS);
  const visible = order.filter(([id]) => bySection.has(id));
  $('#grid').innerHTML = (visible.length > 1 ? '<button id="foldAll"></button>' : '') + visible.map(([id, name]) => {
    const list = bySection.get(id), boxes = Array.from({ length: Math.ceil(list.length / 30) }, (_, i) => list.slice(i * 30, i * 30 + 30));
    const open = searching() || !folds.has(String(id));
    return `<section class="region" data-region="${id}"><h2><button data-fold aria-expanded="${open}">${icon('next')}<b>${name}</b><span></span></button></h2><div ${open ? '' : 'hidden'}>${boxes.map((box, i) => `<section class="box" style="--rows:${Math.ceil(box.length / 5)}">
      <header><b>${boxes.length > 1 ? `Caja ${i + 1}` : `${box.length} en total`}</b><span>${num(box[0].id)} a ${num(box.at(-1).id)}</span><em></em><button data-all>Toda</button></header>
      <div>${box.map(cell).join('')}</div></section>`).join('')}</div></section>`;
  }).join('') || `<div class="empty">${emptyText()}</div>`;
  renderCounts();
}

const allFolded = () => !$('#grid [data-fold][aria-expanded=true]');
const labelFoldAll = () => { if ($('#foldAll')) $('#foldAll').textContent = allFolded() ? 'Desplegar todo' : 'Plegar todo'; };
// Con búsqueda o filtros todo sale desplegado y plegar no se recuerda.
function fold(regions, open) {
  for (const el of regions) {
    el.querySelector('[data-fold]').setAttribute('aria-expanded', open);
    el.lastElementChild.hidden = !open;
    if (!searching()) folds[open ? 'delete' : 'add'](el.dataset.region);
  }
  localStorage.setItem(FOLDS, JSON.stringify([...folds]));
  labelFoldAll();
}

function emptyText() {
  if (ui.status === 'here' && !have.games.size) return '<b>Aún no has marcado juegos</b><p>Marca los que tienes y aquí verás qué te falta y puedes conseguir en ellos.</p><button class="solid" data-go="juegos">Ir a Juegos</button>';
  if (ui.status === 'have' && !ui.q) return '<b>Aún no hay nada por aquí</b><p>Pulsa Marcar y toca los que tengas.</p>';
  return '<b>Ningún resultado</b><p>Prueba con otro nombre o quita filtros.</p><button class="solid" data-clear>Quitar filtros</button>';
}

function renderCounts() {
  const all = (ui.section === 'species' ? species : forms).filter(e => !(ui.mode === 'shiny' && e.noShiny)), n = count(all, ui.mode);
  $('#total').innerHTML = `<b>${n}</b> de ${all.length} ${ui.section === 'species' ? '' : 'formas '}${ui.mode === 'shiny' ? 'shiny' : ''}`;
  $('#totalBar').style.width = `${n / all.length * 100}%`;
  for (const box of document.querySelectorAll('.box')) {
    const cells = box.querySelectorAll('.cell').length, on = box.querySelectorAll('.cell.on').length;
    box.querySelector('em').textContent = `${on}/${cells}`;
    box.classList.toggle('full', on === cells);
    box.querySelector('[data-all]').textContent = on === cells ? 'Quitar' : 'Toda';
  }
  for (const el of document.querySelectorAll('.region')) {
    el.querySelector('h2 span').textContent = `${el.querySelectorAll('.cell.on').length}/${el.querySelectorAll('.cell').length}`;
  }
  labelFoldAll();
}

function refreshCells() {
  for (const el of document.querySelectorAll('#grid .cell')) el.className = `cell${stateClass(entries.get(el.dataset.k))}`;
  renderCounts();
}

function renderTools() {
  document.body.classList.toggle('rare', ui.mode === 'shiny');
  $('meta[name=theme-color]').content = ui.mode === 'shiny' ? '#ebe6fb' : '#dff3ef';
  for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', b.dataset.mode === ui.mode);
  const active = [
    ui.section === 'forms' && ['section', 'Formas'], ui.region && ['region', REGIONS[ui.region - 1]], ui.type && ['type', TYPES[ui.type][0]],
    ui.game && ['game', gameById.get(ui.game).name],
  ].filter(Boolean);
  $('#status').innerHTML = active.map(([k, label]) => `<button class="chip token" data-drop="${k}">${label}${icon('x')}</button>`).join('')
    + Object.entries(STATUS).map(([k, label]) => `<button class="chip" data-status="${k}" aria-pressed="${ui.status === k}">${label}</button>`).join('');
  const badge = $('#openFilters b');
  badge.hidden = !active.length;
  badge.textContent = active.length;
}
const refresh = () => { renderTools(); renderGrid(); };
const filter = change => { Object.assign(ui, change); refresh(); };
const DEFAULTS = { section: 'species', status: 'all', region: 0, type: 0, game: '', q: '' };
const clearFilters = (change = {}) => { $('#q').value = ''; filter({ ...DEFAULTS, ...change }); };

// ---------- Marcar ----------
let marking = false;
function setMarking(on) {
  marking = on;
  document.body.classList.toggle('marking', on);
  $('#marking').hidden = !on;
  $('#markWhat').textContent = ui.mode === 'shiny' ? 'Marcando shiny' : 'Marcando los que tengo';
  if (on) undoStack.length = 0;
}
function mark(keys, on) {
  for (const k of keys) setMark(ui.mode, k, on);
  save();
  refreshCells();
}
function buzz() { navigator.vibrate?.(8); }

const press = { timer: 0, paint: null, moved: false, x: 0, y: 0, cell: null };
const cellAt = (x, y) => document.elementFromPoint(x, y)?.closest('#grid .cell');
const grid = $('#grid');
grid.addEventListener('pointerdown', e => {
  const target = e.target.closest('.cell');
  Object.assign(press, { cell: target, paint: null, moved: false, x: e.clientX, y: e.clientY });
  clearTimeout(press.timer);
  if (target && !marking) press.timer = setTimeout(() => {
    press.moved = true;
    setMarking(true);
    remember();
    mark([target.dataset.k], !target.classList.contains('on'));
    buzz();
  }, 420);
});
grid.addEventListener('pointermove', e => {
  if (!press.cell) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (Math.hypot(dx, dy) > 9) clearTimeout(press.timer);
  if (!marking || press.moved && press.paint === null) return;
  if (press.paint === null) {
    if (Math.abs(dx) < 10) return;
    press.moved = true;
    press.paint = !press.cell.classList.contains('on');
    grid.setPointerCapture(e.pointerId);
    remember();
  }
  const steps = Math.ceil(Math.hypot(dx, dy) / 24), keys = new Set();
  for (let i = 0; i <= steps; i++) {
    const c = cellAt(press.x + dx * i / steps, press.y + dy * i / steps);
    if (c && c.classList.contains('on') !== press.paint) keys.add(c.dataset.k);
  }
  Object.assign(press, { x: e.clientX, y: e.clientY });
  if (keys.size) { mark(keys, press.paint); buzz(); }
});
for (const type of ['pointerup', 'pointercancel']) grid.addEventListener(type, () => { clearTimeout(press.timer); press.cell = null; });
grid.addEventListener('contextmenu', e => e.preventDefault());
grid.addEventListener('click', e => {
  if (press.moved) { press.moved = false; return; }
  const all = e.target.closest('[data-all]'), target = e.target.closest('.cell'), header = e.target.closest('[data-fold]');
  if (e.target.id === 'foldAll') fold(document.querySelectorAll('.region'), allFolded());
  else if (header) {
    const region = header.closest('.region');
    fold([region], header.ariaExpanded !== 'true');
    if (region.getBoundingClientRect().top < 0) region.scrollIntoView();
  } else if (all) {
    const cells = [...all.closest('.box').querySelectorAll('.cell')], on = cells.some(c => !c.classList.contains('on'));
    remember();
    mark(cells.map(c => c.dataset.k), on);
    buzz();
  } else if (target && marking) {
    remember();
    mark([target.dataset.k], !target.classList.contains('on'));
    buzz();
  } else if (target) openFicha(target.dataset.k, target.querySelector('img'));
});
$('#mark').onclick = () => setMarking(true);
$('#markDone').onclick = () => setMarking(false);
$('#undo').onclick = () => {
  const before = undoStack.pop();
  if (!before) return toast('Nada que deshacer');
  have.own = new Set(before.own);
  have.shiny = new Set(before.shiny);
  save();
  refreshCells();
};

// ---------- Capas y botón Atrás ----------
const layers = [];
function openLayer(close, el) { layers.push(close); el.style.zIndex = 20 + layers.length; history.pushState({ depth: layers.length }, ''); }
addEventListener('popstate', ({ state }) => { while (layers.length > (state?.depth ?? 0)) layers.pop()(); });
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) history.back(); });

function openSheet(html) {
  const sheet = $('#sheet');
  sheet.querySelector('.panel').innerHTML = `<i class="grab"></i>${html}`;
  if (!sheet.hidden) return;
  sheet.hidden = false;
  openLayer(() => { sheet.classList.add('out'); setTimeout(() => { sheet.hidden = true; sheet.classList.remove('out'); }, 200); }, sheet);
}
let toastTimer;
function toast(text, action, run) {
  const el = $('#toast');
  el.innerHTML = `<span>${text}</span>${action ? `<button>${action}</button>` : ''}`;
  el.classList.add('show');
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('show'); run(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 12000 : 2600);
}

function openFilters() {
  const chip = (k, v, label, style = '') => `<button class="chip" data-set="${k}" data-v="${v}" aria-pressed="${String(ui[k]) === String(v)}" ${style}>${label}</button>`;
  const sorted = [...myGames(), ...games.filter(g => !have.games.has(g.id))];
  openSheet(`<h2>Filtros</h2>
    <h3>Mostrar</h3><div class="wrap">${chip('section', 'species', 'Especies')}${chip('section', 'forms', 'Formas y variantes')}</div>
    <h3>Región</h3><div class="wrap">${REGIONS.map((r, i) => chip('region', i + 1, r)).join('')}</div>
    <h3>Tipo</h3><div class="wrap">${Object.entries(TYPES).map(([id, [name, color]]) => chip('type', id, name, `style="--c:${color}"`)).join('')}</div>
    <h3>Sale en el juego</h3><div class="wrap">${sorted.map(g => chip('game', g.id, g.name, `style="--c:${g.color}"`)).join('')}</div>
    <div class="actions"><button data-clear>Quitar todo</button><button class="solid" data-close>Ver <span id="found">${shown.length}</span></button></div>`);
}
$('#openFilters').onclick = openFilters;
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-set]');
  if (b) {
    const { set: k, v } = b.dataset, value = k === 'region' || k === 'type' ? +v : v;
    filter({ [k]: ui[k] === value ? DEFAULTS[k] : value });
  } else if (e.target.closest('[data-clear]')) clearFilters();
  else return;
  for (const c of $('#sheet').querySelectorAll('[data-set]')) c.setAttribute('aria-pressed', String(ui[c.dataset.set]) === c.dataset.v);
  $('#found').textContent = shown.length;
});
$('#status').addEventListener('click', e => {
  const { status, drop } = e.target.closest('button')?.dataset ?? {};
  if (status) filter({ status });
  if (drop) filter({ [drop]: DEFAULTS[drop] });
});
$('#mode').addEventListener('click', e => {
  const mode = e.target.closest('button')?.dataset.mode;
  if (mode) { filter({ mode }); if (marking) setMarking(true); }
});
let typing;
$('#q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => filter({ q: e.target.value }), 120); });
$('#q').addEventListener('keydown', e => e.key === 'Enter' && e.target.blur());
grid.addEventListener('click', e => { if (e.target.closest('[data-clear]')) clearFilters(); });

// ---------- Pestañas ----------
const scrolls = {};
function go(tab) {
  scrolls[ui.tab] = scrollY;
  ui.tab = tab;
  if (tab !== 'cajas') setMarking(false);
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== tab;
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-current', b.dataset.tab === tab);
  document.body.dataset.tab = tab;
  ({ cajas: refresh, juegos: renderGames, progreso: renderProgress })[tab]();
  scrollTo(0, scrolls[tab] ?? 0);
}
$('#nav').addEventListener('click', e => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab === ui.tab) scrollTo({ top: 0, behavior: 'smooth' });
  else if (tab) go(tab);
});
document.addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) go(to); });
function showInGrid(change) { clearFilters(change); scrolls.cajas = 0; go('cajas'); }

// ---------- Juegos ----------
const onlySpecies = g => species.filter(s => g.keys.has(s.key));
function renderGames() {
  const list = games.filter(g => ui.games === 'all' || have.games.has(g.id) === (ui.games === 'have'));
  const byGen = Map.groupBy(list, g => g.gen);
  $('#juegos').innerHTML = `<header class="hero"><div><h1>Juegos</h1><p><b>${have.games.size}</b> de ${games.length}, con expansiones</p></div>
    <div class="bar big"><i style="width:${have.games.size / games.length * 100}%"></i></div></header>
    <div class="tools"><div class="chips">${['all', 'have', 'miss'].map(k => `<button class="chip" data-games="${k}" aria-pressed="${ui.games === k}">${STATUS[k]}</button>`).join('')}</div></div>
    ${[...byGen].map(([gen, items]) => `<h2>${gen ? `${gen}.ª generación` : 'En el móvil'}</h2><div class="shelf">${items.map(gameCard).join('')}</div>`).join('') || '<div class="empty"><b>Aún no hay juegos aquí</b><p>Toca el círculo de los que tengas.</p></div>'}`;
}
const gameCard = g => {
  const list = onlySpecies(g), n = count(list, 'own'), on = have.games.has(g.id);
  return `<article class="game${on ? ' on' : ''}" style="--c:${g.color}" data-game="${g.id}">
    <img src="${cover(g)}" loading="lazy" decoding="async" alt="" draggable="false"><button class="tick" aria-pressed="${on}" aria-label="Tengo ${g.name}">${icon('check')}</button>
    <div><small>${g.of ? 'Expansión' : g.console}</small><b>${g.name}</b><span class="bar"><i style="width:${n / list.length * 100}%"></i></span><small>${n} de ${list.length}</small></div></article>`;
};
function toggleGame(id) {
  have.games[have.games.has(id) ? 'delete' : 'add'](id);
  save();
  buzz();
}
$('#juegos').addEventListener('click', e => {
  const chip = e.target.closest('[data-games]'), card = e.target.closest('.game');
  if (chip) { ui.games = chip.dataset.games; renderGames(); }
  else if (card && e.target.closest('.tick')) { toggleGame(card.dataset.game); renderGames(); }
  else if (card) openGame(card.dataset.game);
});
function openGame(id) {
  const g = gameById.get(id), list = onlySpecies(g), missing = list.filter(s => !have.own.has(s.key)), on = have.games.has(id);
  openSheet(`<div class="gamehead" style="--c:${g.color}"><img src="${cover(g)}" alt=""><small>${g.of ? `Expansión, ${g.console}` : g.console}</small><h2>${g.name}</h2></div>
    <button class="owned${on ? ' on' : ''}" data-own="${id}">${icon('check')}${on ? 'Lo tengo' : 'No lo tengo'}</button>
    <p class="lead">${missing.length ? `Te faltan <b>${missing.length}</b> de los ${list.length} que se consiguen aquí.` : `Tienes los ${list.length} que se consiguen aquí.`}</p>
    <div class="strip">${missing.slice(0, 24).map(s => `<button data-open="${s.key}" aria-label="${s.name}">${picture(s.img)}</button>`).join('')}</div>
    <p class="fine">${id === 'go' ? 'Cuenta los que ya han salido en Pokémon GO, a 17 de diciembre de 2026. Algunos solo aparecen en eventos, incursiones o ciertos países.' : 'Cuenta lo que se captura en el juego, más evoluciones y crías. No incluye eventos ni intercambios con otras ediciones.'}</p>
    <div class="actions"><button data-see="all">Ver todos</button><button class="solid" data-see="miss">Ver los que faltan</button></div>`);
  $('#sheet').onclick = e => {
    const { own, open, see } = e.target.closest('button')?.dataset ?? {};
    if (own) { toggleGame(own); renderGames(); if (!ficha.hidden) renderWhere(); openGame(own); }
    if (open && ficha.hidden) openFicha(open);
    else if (open) { history.back(); renderFicha(open); }
    if (see) { history.go(-layers.length); ui.mode = 'own'; showInGrid({ game: id, status: see }); }
  };
}

// ---------- Progreso ----------
let installPrompt;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (ui.tab === 'progreso') renderProgress(); });
const ring = (n, total, label, kind) => `<button class="ring ${kind}" data-ring="${kind}" style="--p:${n / total}">
  <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100"/></svg>
  <span><b>${n}</b><small>de ${total}</small></span><em>${label}</em></button>`;
function renderProgress() {
  const mine = reachable(), next = species.filter(s => !have.own.has(s.key) && mine.has(s.key)).length;
  const line = (label, list, attr) => {
    const own = count(list, 'own'), rare = count(list, 'shiny');
    return `<button class="line" ${attr}><b>${label}</b><span>${own}/${list.length}${rare ? `<i>${icon('shiny')}${rare}</i>` : ''}</span><span class="bar"><i style="width:${own / list.length * 100}%"></i></span></button>`;
  };
  $('#progreso').innerHTML = `<header class="hero"><div><h1>Progreso</h1><p>Tu colección de un vistazo</p></div></header>
    <div class="card rings">${ring(count(species, 'own'), species.length, 'Tengo', 'own')}${ring(count(species, 'shiny'), species.length, 'Shiny', 'shiny')}</div>
    <button class="card reach" data-here>${have.games.size
      ? `<b>${next}</b><span>te faltan y puedes conseguirlos en ${have.games.size === 1 ? 'tu juego' : `tus ${have.games.size} juegos`}</span>`
      : '<b>?</b><span>Marca tus juegos para ver qué puedes conseguir ya</span>'}${icon('next')}</button>
    <h2>Regiones</h2><div class="card">${REGIONS.map((r, i) => line(r, species.filter(s => s.gen === i + 1), `data-region="${i + 1}"`)).join('')}</div>
    <h2>Formas y variantes</h2><div class="card">${Object.entries(GROUPS).map(([g, name]) => line(name, forms.filter(f => f.group === g), 'data-forms')).join('')}</div>
    <h2>Copia de seguridad</h2><div class="card pad"><p>Todo se guarda solo en este móvil. Si borras los datos del navegador, se pierde: guarda una copia de vez en cuando.</p>
      <p class="fine">${lastBackup ? `Última copia: ${new Date(lastBackup).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Aún no has guardado ninguna copia.'}</p>
      <div class="actions"><button id="import">Recuperar</button><button class="solid" id="export">Guardar copia</button></div></div>
    <h2>Sin conexión</h2><div class="card pad"><p>Guarda en el móvil las imágenes, los gritos y los modelos: se ven sin red y los conservas aunque desaparezcan de internet.</p><div id="download"></div></div>
    ${installPrompt ? '<button class="solid wide" id="install">Instalar en el móvil</button>' : ''}
    <p class="fine about">Vitrina es un proyecto personal no oficial, sin relación con Nintendo, Game Freak, Creatures ni The Pokémon Company, dueños de los personajes, imágenes y modelos.
      Datos e imágenes: PokéAPI. Modelos 3D: archivo de Lilothestitch16 en GitHub. Portadas: libretro-thumbnails, WikiDex y GameTDB. Pokémon GO: One More Catch. Reducción de imágenes: wsrv.nl.</p>`;
  renderDownload();
}
$('#progreso').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.region) showInGrid({ region: +b.dataset.region });
  else if ('forms' in b.dataset) showInGrid({ section: 'forms' });
  else if (b.dataset.ring) { ui.mode = b.dataset.ring; showInGrid({ status: 'have' }); }
  else if ('here' in b.dataset) have.games.size ? (ui.mode = 'own', showInGrid({ status: 'here' })) : go('juegos');
  else if (b.dataset.save) startDownload(b.dataset.save === 'all');
  else if (b.id === 'pause') job.control.abort();
  else if (b.id === 'export') exportBackup();
  else if (b.id === 'import') $('#file').click();
  else if (b.id === 'install') { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; renderProgress(); }
});

// ---------- Descarga completa ----------
let job;
const amount = bytes => (bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toLocaleString('es', { maximumFractionDigits: 1 })} GB`);
async function renderDownload() {
  const box = $('#download');
  if (!box) return;
  if (job) {
    const { done, total } = job;
    box.innerHTML = `<p class="fine">${total ? `${done.toLocaleString('es')} de ${total.toLocaleString('es')} archivos. Deja la app abierta.` : 'Mirando qué falta'}</p>
      <span class="bar big"><i style="width:${total ? done / total * 100 : 0}%"></i></span><div class="actions"><button id="pause">Pausar</button></div>`;
    return;
  }
  box.innerHTML = `<p class="fine"></p><div class="actions"><button data-save="images">Imágenes y gritos<small>110 MB</small></button><button class="solid" data-save="all">Todo con 3D<small>1,1 GB</small></button></div>`;
  const { usage = 0 } = await navigator.storage?.estimate?.() ?? {};
  if (box.firstChild?.className === 'fine' && !job) box.firstChild.textContent = `Ahora ocupa ${amount(usage)}. Hazlo con wifi: las imágenes se bajan grandes (unos 380 MB) y se reducen al guardarlas. Si lo dejas a medias, sigue donde iba.`;
}
async function startDownload(withModels) {
  if (!navigator.serviceWorker?.controller) return toast('Cierra la app y vuelve a abrirla para descargar');
  const everything = [...entries.values(), ...species.flatMap(variantsOf)];
  const images = new Set(games.map(cover));
  for (const { img, noShiny } of everything) for (const shiny of noShiny ? [false] : [false, true]) for (const width of [210, 512]) images.add(thumb(img, shiny, width));
  for (const { img } of everything) images.add(cry(img));
  const models = new Map(everything.filter(e => e.model).map(e => [`${num(e.id)}_${e.model}`, e.gen]));
  const control = new AbortController();
  job = { control, done: 0, total: 0 };
  renderDownload();
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  let painted = 0, text;
  try {
    const { download } = await import('./offline.js');
    const left = await download([...images], withModels ? [...models].map(([key, gen]) => [gen, key]) : [], control.signal, (done, total) => {
      Object.assign(job, { done, total });
      if (performance.now() - painted > 300) { painted = performance.now(); renderDownload(); }
    });
    text = control.signal.aborted ? 'Descarga en pausa' : left ? `Faltan ${left} archivos: vuelve a intentarlo` : 'Todo guardado en el móvil';
  } catch (e) { text = e.message; }
  job = null;
  awake?.release();
  renderDownload();
  toast(text);
}

async function exportBackup() {
  const name = `vitrina-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify({ app: 'vitrina', v: 1, ...Object.fromEntries(KINDS.map(k => [k, [...have[k]]])) })], name, { type: 'application/json' });
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  lastBackup = Date.now();
  save();
  renderProgress();
  toast('Copia guardada en Descargas');
}
$('#file').addEventListener('change', async ({ target }) => {
  const file = target.files[0];
  target.value = '';
  if (!file) return;
  const copy = await file.text().then(JSON.parse).catch(() => null);
  if (copy?.app !== 'vitrina' || !KINDS.every(k => Array.isArray(copy[k]))) return toast('Ese archivo no es una copia de Vitrina');
  const valid = { own: copy.own.filter(k => entries.has(k)), shiny: copy.shiny.filter(k => entries.has(k)), games: copy.games.filter(k => gameById.has(k)) };
  openSheet(`<h2>Recuperar copia</h2><p class="lead">La copia tiene <b>${valid.own.length}</b> marcados, <b>${valid.shiny.length}</b> shiny y <b>${valid.games.length}</b> juegos.
    Sustituye a lo que hay ahora: ${have.own.size} marcados, ${have.shiny.size} shiny y ${have.games.size} juegos.</p>
    <div class="actions"><button data-close>Cancelar</button><button class="solid" id="restore">Sustituir</button></div>`);
  $('#restore').onclick = () => {
    for (const k of KINDS) have[k] = new Set(valid[k]);
    save();
    renderProgress();
    history.back();
    toast('Copia recuperada');
  };
});

// ---------- Ficha ----------
const ficha = $('#ficha'), canvas = $('#canvas'), poster = $('#poster');
const view = { key: '', variant: null, shiny: false, list: [], token: 0 };
let viewer;

const variantsOf = s => [
  { ...s, label: s.label || 'Normal' }, ...(formsOf.get(s.id) ?? []),
  ...(data.views[s.id] ?? []).map(([label, img, model, types]) => ({ key: null, id: s.id, name: s.name, label, img, model, types, gen: s.gen })),
];

function openFicha(key, from) {
  const wasOpen = !ficha.hidden;
  if (!wasOpen) view.list = shown.some(e => e.key === key) && ui.tab === 'cajas' ? shown.map(e => e.key) : species.map(s => s.key);
  const swap = () => {
    if (from) from.style.viewTransitionName = '';
    ficha.hidden = false;
    document.body.classList.add('locked');
    renderFicha(key, ui.mode === 'shiny');
    if (from) poster.style.viewTransitionName = 'mon';
  };
  if (!wasOpen) openLayer(closeFicha, ficha);
  if (from && document.startViewTransition) {
    from.style.viewTransitionName = 'mon';
    document.startViewTransition(swap).finished.finally(() => { poster.style.viewTransitionName = ''; });
  } else swap();
}
function closeFicha() {
  view.token++;
  viewer?.clear();
  ficha.classList.add('out');
  setTimeout(() => { ficha.hidden = true; ficha.classList.remove('out'); }, 180);
  document.body.classList.remove('locked');
  if (ui.tab === 'cajas') refreshCells(); else go(ui.tab);
}

function renderFicha(key, shiny = view.shiny) {
  const e = entries.get(key), s = species[e.id - 1];
  view.key = key;
  $('#info').innerHTML = `<div class="name"><div><small>${num(s.id)}</small><h1>${s.name}</h1><p id="genus"></p></div><div id="types"></div></div>
    <div class="variants">${variantsOf(s).length > 1 ? variantsOf(s).map((v, i) => `<button data-variant="${i}">${picture(v.img, shiny)}<span>${v.label}</span></button>`).join('') : ''}</div>
    <p id="flavor"></p><dl id="body"></dl>${evolutionLine(s)}<h2>Dónde conseguirlo</h2><div class="where" id="where"></div><h2>Estadísticas base</h2><div id="stats"></div>`;
  ficha.scrollTop = 0;
  $('#info .variants').hidden = variantsOf(s).length < 2;
  loadTexts().then(t => {
    if (view.key !== key) return;
    const [flavor, genus, , , stats] = t[s.id - 1];
    $('#genus').textContent = genus;
    $('#flavor').textContent = flavor;
    renderBody(t);
    $('#stats').innerHTML = stats.map((n, i) => `<div><span>${STATS[i]}</span><b>${n}</b><span class="bar"><i style="width:${Math.min(100, n / 1.8)}%"></i></span></div>`).join('');
  }).catch(() => { $('#flavor').textContent = 'Sin conexión: no se ha podido cargar la descripción.'; });
  const at = view.list.indexOf(key);
  $('#prev').disabled = at < 1;
  $('#next').disabled = at < 0 || at === view.list.length - 1;
  showVariant(variantsOf(s).findIndex(v => v.key === key), shiny);
}

const measures = (t, v) => t[v.id - 1][5]?.[pokemonId(v.img)] ?? t[v.id - 1].slice(2, 4);
const metres = height => `${(height / 10).toLocaleString('es')} m`;
function renderBody(t) {
  const { variant: v } = view, [height, weight] = measures(t, v);
  $('#body').innerHTML = `<div><dt>Altura</dt><dd>${metres(height)}</dd></div><div><dt>Peso</dt><dd>${weight ? `${(weight / 10).toLocaleString('es')} kg` : '???'}</dd></div><div><dt>Región</dt><dd>${REGIONS[v.gen - 1]}</dd></div>`;
}

function evolutionLine(s) {
  let root = s.id;
  while (data.evo[root]) root = data.evo[root][0];
  if (!children.has(root)) return '';
  const mon = id => `<button data-open="${id}" class="${id === s.id ? 'me' : ''}${have.own.has(String(id)) ? ' on' : ''}">${picture(id)}<span>${species[id - 1].name}</span></button>`;
  const branch = (id, list = children.get(id)) => list.map(([to, [, how]]) => `<div class="evo">${mon(+to)}<p>${how}</p></div>${children.has(+to) ? `<div class="${list.length > 1 ? 'deeper' : ''}">${branch(+to)}</div>` : ''}`).join('');
  return `<h2>Evoluciones</h2><div class="tree"><div class="evo">${mon(root)}</div>${branch(root)}</div>`;
}

function showVariant(index, shiny) {
  const s = species[entries.get(view.key).id - 1], v = variantsOf(s)[index];
  Object.assign(view, { variant: v, shiny: shiny && !v.noShiny, index });
  const [a, b = a] = v.types.map(t => TYPES[t][1]);
  ficha.style.setProperty('--a', a);
  ficha.style.setProperty('--b', b);
  $('#types').innerHTML = v.types.map(t => `<span class="type" style="--c:${TYPES[t][1]}">${TYPES[t][0]}</span>`).join('');
  for (const el of document.querySelectorAll('.variants button')) {
    const on = +el.dataset.variant === index, { key } = variantsOf(s)[el.dataset.variant];
    el.setAttribute('aria-pressed', on);
    el.classList.toggle('on', key !== null && have.own.has(key));
    if (on) el.parentElement.scrollTo({ left: el.offsetLeft - el.parentElement.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }
  renderWhere();
  loadTexts().then(t => view.variant === v && renderBody(t)).catch(() => {});
  $('#look').setAttribute('aria-pressed', view.shiny);
  $('#look').hidden = Boolean(v.noShiny);
  renderMarks();
  loadStage();
}

function renderWhere() {
  const { variant: v } = view;
  const sources = games.filter(g => v.key && g.keys.has(v.key)).sort((x, y) => have.games.has(y.id) - have.games.has(x.id));
  $('#where').innerHTML = sources.map(g => `<button data-game="${g.id}" class="${have.games.has(g.id) ? 'on' : ''}" style="--c:${g.color}">${have.games.has(g.id) ? icon('check') : ''}${g.name}</button>`).join('')
    || `<p>${v.key ? 'Solo por evento, regalo o traslado desde otros juegos o aplicaciones.' : 'Es una forma temporal de combate: no se guarda en la caja.'}</p>`;
}

function renderMarks() {
  const { key, noShiny } = view.variant;
  for (const [id, kind, yes, no] of [['#have', 'own', 'Lo tengo', 'Me falta'], ['#haveShiny', 'shiny', 'Shiny', 'Shiny']]) {
    const on = key !== null && have[kind].has(key);
    $(id).setAttribute('aria-pressed', on);
    $(id).disabled = key === null || kind === 'shiny' && Boolean(noShiny);
    $(`${id} span`).textContent = on ? yes : no;
  }
}

async function loadStage() {
  const { variant: v, shiny } = view, token = ++view.token, note = $('#stageNote');
  poster.src = thumb(v.img, shiny, 512);
  ficha.classList.remove('live');
  viewer?.clear();
  $('#act').hidden = $('#size').hidden = true;
  note.className = '';
  if (!v.model) { note.textContent = 'Imagen: aún no hay modelo 3D'; return; }
  note.textContent = 'Cargando 3D';
  note.className = 'busy';
  try {
    viewer ??= (await import('./viewer.js')).createViewer(canvas);
    if (token !== view.token) return;
    const [height] = await loadTexts().then(t => measures(t, v), () => [0]);
    const done = await viewer.show(v.gen, `${num(v.id)}_${v.model}`, shiny, height / 10);
    if (!done || token !== view.token) return;
    ficha.classList.add('live');
    $('#act').hidden = !viewer.animated;
    $('#size').hidden = !height;
    note.className = '';
    view.height = height;
    noteSize();
  } catch (error) {
    if (token !== view.token || error.name === 'AbortError') return;
    note.className = '';
    note.textContent = navigator.onLine ? 'Imagen: el modelo 3D no ha cargado' : 'Imagen: sin conexión para el 3D';
  }
}

const toggleHere = kind => {
  const { key } = view.variant;
  setMark(kind, key, !have[kind].has(key));
  save();
  buzz();
  renderMarks();
  for (const el of document.querySelectorAll('.variants button')) {
    const { key: k } = variantsOf(species[view.variant.id - 1])[el.dataset.variant];
    el.classList.toggle('on', k !== null && have.own.has(k));
  }
};
$('#have').onclick = () => toggleHere('own');
$('#haveShiny').onclick = () => toggleHere('shiny');
$('#look').onclick = () => showVariant(view.index, !view.shiny);
$('#act').onclick = () => viewer.play();
const noteSize = () => { $('#stageNote').textContent = viewer.comparing ? `${metres(view.height)}, junto a una persona de 1,7 m` : ''; };
$('#size').onclick = () => {
  viewer.compare(!viewer.comparing);
  $('#size').setAttribute('aria-pressed', viewer.comparing);
  noteSize();
};
let voice;
$('#cry').onclick = async () => {
  const { img } = view.variant;
  try {
    const response = await fetch(cry(img));
    if (!response.ok) throw new Error(response.status);
    const url = URL.createObjectURL(await response.blob());
    voice?.pause();
    voice = Object.assign(new Audio(url), { volume: .5 });
    voice.onended = voice.onpause = () => URL.revokeObjectURL(url);
    if (view.variant?.img === img && !ficha.hidden) await voice.play();
  } catch { toast(navigator.onLine ? 'No se ha podido oír el grito' : 'Sin conexión para este grito'); }
};
const step = d => { const key = view.list[view.list.indexOf(view.key) + d]; if (key) renderFicha(key); };
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#info').addEventListener('click', e => {
  const { variant, open, game } = e.target.closest('button')?.dataset ?? {};
  if (variant) showVariant(+variant, view.shiny);
  if (open && open !== view.key) renderFicha(open);
  if (game) {
    if (!$('#sheet').hidden) history.back(); // La ficha se abrió desde un juego: se vuelve a él.
    openGame(game);
  }
});

// ---------- Arranque ----------
history.replaceState({ depth: 0 }, '');
go('cajas');
navigator.storage?.persist?.();
(window.requestIdleCallback ?? setTimeout)(() => loadTexts().catch(() => {}));

if ('serviceWorker' in navigator) {
  const registration = await navigator.serviceWorker.register('sw.js');
  const offer = worker => worker && navigator.serviceWorker.controller && toast('Hay una versión nueva', 'Actualizar', () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    worker.postMessage('update');
  });
  offer(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker.addEventListener('statechange', () => worker.state === 'installed' && offer(worker));
  });
}
