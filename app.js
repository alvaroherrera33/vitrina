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
const generation = n => `${n}.ª generación`;
const icon = id => `<svg><use href="#i-${id}"/></svg>`;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nameKey = s => plain(s).replace(/[\s.'’-]/g, '');
const num = n => String(n).padStart(4, '0');
function thumb(img, shiny, width = 210) {
  if (String(img).startsWith('https:')) return `https://wsrv.nl/?url=${encodeURIComponent(img)}&w=512&output=webp&q=88&default=${encodeURIComponent(img)}`;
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
const specials = data.specials.map(s => ({ ...s, id: null, group: 'special', model: null, noShiny: true }));
const entries = new Map([...specials, ...species, ...forms].map(e => [e.key, e]));
const formsOf = Map.groupBy(forms, f => f.id);
const games = data.games.map(([id, name, gen, console, color, of, cover, dex, extra]) =>
  ({ id, name, gen, console, color: `#${color}`, of, cover, keys: new Set([...dex.map(String), ...extra.map(i => forms[i].key)]) }));
const gameById = new Map(games.map(g => [g.id, g]));
const TWINS = new Map([['red', 'blue'], ['gold', 'silver'], ['ruby', 'sapphire'], ['firered', 'leafgreen'], ['diamond', 'pearl'], ['heartgold', 'soulsilver'],
  ['black', 'white'], ['black-2', 'white-2'], ['x', 'y'], ['omega-ruby', 'alpha-sapphire'], ['sun', 'moon'], ['ultra-sun', 'ultra-moon'],
  ['lets-go-pikachu', 'lets-go-eevee'], ['sword', 'shield'], ['brilliant-diamond', 'shining-pearl'], ['scarlet', 'violet']].flatMap(([a, b]) => [[a, b], [b, a]]));
const children = Map.groupBy(Object.entries(data.evo), ([, [from]]) => from);
let texts;
const loadTexts = () => texts ??= Promise.all(['text', 'facts'].map(f => fetch(`data/${f}.json`).then(r => r.json())))
  .then(([t, facts]) => Object.assign(t, { facts })).catch(e => { texts = null; throw e; });

// ---------- Colección ----------
const STORE = 'vitrina', REMINDED = 'vitrina-aviso';
const KINDS = ['own', 'shiny', 'games'];
const readStore = text => { const saved = JSON.parse(text) ?? {}; return [saved, Object.fromEntries(KINDS.map(k => [k, new Set(saved[k])]))]; };
let unreadable = false;
const [saved, have] = (() => {
  const text = localStorage.getItem(STORE) ?? '{}';
  try { return readStore(text); } catch {
    unreadable = true;
    localStorage.setItem('vitrina-rota', text);
    return readStore('{}');
  }
})();
// Otra ventana ha cambiado la colección: sin recargar, esta la pisaría al guardar.
addEventListener('storage', e => { if (e.key === STORE) location.reload(); });
let lastBackup = saved.backup ?? 0, unsaved = saved.unsaved ?? true; // `unsaved`: hay cambios que no están en ninguna copia.
const undoStack = [];
const snapshot = () => ({ own: [...have.own], shiny: [...have.shiny] });
// Pide que Android no borre la colección ni el paquete cuando falte espacio.
navigator.storage?.persist?.();
const collection = () => Object.fromEntries(KINDS.map(k => [k, [...have[k]]]));
function save(copied = false) {
  unsaved = !copied;
  if (copied) lastBackup = Date.now();
  localStorage.setItem(STORE, JSON.stringify({ v: 1, ...collection(), backup: lastBackup, unsaved }));
}
const DAY = 864e5;
const backupDue = () => unsaved && have.own.size + have.games.size > 0 && Date.now() - lastBackup > 14 * DAY;
const remember = () => { undoStack.push(snapshot()); if (undoStack.length > 50) undoStack.shift(); };

function setMark(kind, key, on) {
  const { form, id, noShiny } = entries.get(key);
  if (kind === 'shiny' && noShiny) return;
  if (!on) {
    for (const k of form ? [key] : [key, ...keysOf(formsOf.get(id) ?? [])]) {
      have[kind].delete(k);
      have.shiny.delete(k);
    }
    return;
  }
  for (const k of form ? [key, String(id)] : [key]) {
    have.own.add(k);
    if (kind === 'shiny') have.shiny.add(k);
  }
}
const count = (list, kind) => list.reduce((n, e) => n + have[kind].has(e.key), 0);
const myGames = () => games.filter(g => have.games.has(g.id));
const haveEdition = id => games.some(g => (g.of || g.id) === id && have.games.has(g.id));
const offered = () => games.filter(g => { const id = g.of || g.id; return haveEdition(id) || !haveEdition(TWINS.get(id)); });
const reachable = () => new Set(myGames().flatMap(g => [...g.keys]));

// ---------- Rejilla ----------
const ui = { tab: 'pokedex', mode: 'own', section: 'species', status: 'all', region: 0, type: 0, game: '', group: '', q: '', games: 'all' };
let shown = [];
const picked = new Set();
const FOLDS = 'vitrina-plegadas';
const folds = new Set(JSON.parse(localStorage.getItem(FOLDS) ?? '[]'));
const inSection = () => (ui.section === 'species' ? [...specials, ...species] : forms).filter(e => !(ui.mode === 'shiny' && e.noShiny));
const searching = () => Boolean(ui.q || ui.region || ui.type || ui.game || ui.group);

function matches() {
  const q = nameKey(ui.q), number = /^\d+$/.test(q) && String(+q);
  const mine = ui.status === 'here' && reachable(), game = gameById.get(ui.game);
  return inSection().filter(e => {
    const got = have[ui.mode].has(e.key);
    return (ui.status === 'all' || (ui.status === 'have' ? got : !got))
      && (!mine || mine.has(e.key)) && (!game || game.keys.has(e.key))
      && (!ui.region || e.gen === ui.region) && (!ui.group || e.group === ui.group) && (!ui.type || e.types.includes(ui.type))
      && (!q || (number ? String(e.id).startsWith(number) : nameKey(`${e.name} ${e.form ? e.label : ''}`).includes(q)));
  });
}

const spoken = e => `${e.name}${e.form ? `, ${e.label}` : ''}${have[ui.mode].has(e.key) ? ', lo tengo' : ''}`;
const cell = e => `<button class="cell${stateClass(e)}" data-k="${e.key}" aria-label="${spoken(e)}" ${editing ? `aria-pressed="${picked.has(e.key)}"` : ''}>${picture(e.img, ui.mode === 'shiny')}<i>${e.id ? num(e.id) : e.name}</i></button>`;
const stateClass = e => (have[ui.mode].has(e.key) ? ' on' : '') + (ui.mode === 'own' && have.shiny.has(e.key) ? ' star' : '') + (picked.has(e.key) ? ' sel' : '');

function renderGrid() {
  shown = matches();
  const bySection = Map.groupBy(shown, e => e.group ?? e.gen);
  const order = ui.section === 'species' ? [['special', 'Ocasión especial'], ...REGIONS.map((name, i) => [i + 1, generation(i + 1), name])] : Object.entries(GROUPS);
  const visible = order.filter(([id]) => bySection.has(id));
  shown = visible.flatMap(([id]) => bySection.get(id)); // Las flechas de la ficha siguen el orden de la pantalla.
  $('#grid').innerHTML = (visible.length > 1 ? '<button id="foldAll"></button>' : '') + visible.map(([id, name, place]) => {
    const list = bySection.get(id), open = searching() || !folds.has(String(id));
    return `<section class="region" data-region="${id}"><h2><button data-fold aria-expanded="${open}">${icon('next')}<b>${name}${place ? `<small>${place}</small>` : ''}</b><span></span></button><button data-all></button></h2>
      <div class="cells" style="--rows:${Math.ceil(list.length / 5)}" ${open ? '' : 'hidden'}>${list.map(cell).join('')}</div></section>`;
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
  if (ui.status === 'have' && !ui.q) return '<b>Aún no hay nada por aquí</b><p>Pulsa Editar para registrar los que tengas.</p>';
  return '<b>Ningún resultado</b><p>Prueba con otro nombre o quita filtros.</p><button class="solid" data-clear>Quitar filtros</button>';
}

function renderCounts() {
  const all = inSection().filter(e => e.group !== 'special'), n = count(all, ui.mode);
  $('#total').innerHTML = `<b>${n}</b> de ${all.length} ${ui.section === 'species' ? '' : 'formas '}${ui.mode === 'shiny' ? 'shiny' : ''}`;
  $('#totalBar').style.width = `${n / all.length * 100}%`;
  for (const el of document.querySelectorAll('.region')) {
    const total = el.querySelectorAll('.cell').length, on = el.querySelectorAll('.cell.on').length;
    el.querySelector('h2 span').textContent = `${on}/${total}`;
    el.classList.toggle('full', on === total);
    el.querySelector('[data-all]').textContent = el.querySelectorAll('.cell.sel').length === total ? 'Ninguno' : 'Todos';
  }
  if (editing) renderEdit();
  labelFoldAll();
}

function refreshCells() {
  for (const el of document.querySelectorAll('#grid .cell')) {
    const e = entries.get(el.dataset.k);
    el.className = `cell${stateClass(e)}`;
    el.ariaLabel = spoken(e);
    el.ariaPressed = editing ? picked.has(e.key) : null;
  }
  renderCounts();
}

function renderTools() {
  document.body.classList.toggle('rare', ui.mode === 'shiny');
  $('meta[name=theme-color]').content = ui.mode === 'shiny' ? '#ebe6fb' : '#dff3ef';
  for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', b.dataset.mode === ui.mode);
  const active = [
    ui.section === 'forms' && ['section', 'Formas'], ui.group && ['group', GROUPS[ui.group]], ui.region && ['region', generation(ui.region)], ui.type && ['type', TYPES[ui.type][0]],
    ui.game && ['game', gameById.get(ui.game).name],
  ].filter(Boolean);
  $('#status').innerHTML = active.map(([k, label]) => `<button class="chip token" data-drop="${k}">${label}${icon('x')}</button>`).join('')
    + Object.entries(STATUS).map(([k, label]) => `<button class="chip" data-status="${k}" aria-pressed="${ui.status === k}">${label}</button>`).join('');
  const badge = $('#openFilters b');
  badge.hidden = !active.length;
  badge.textContent = active.length;
}
const refresh = () => { renderTools(); renderGrid(); };
const filter = change => { Object.assign(ui, 'section' in change && { group: '' }, change); refresh(); };
const DEFAULTS = { section: 'species', status: 'all', region: 0, type: 0, game: '', group: '', q: '' };
const clearFilters = (change = {}) => { $('#q').value = ''; filter({ ...DEFAULTS, ...change }); };

// ---------- Modo edición ----------
let editing = false;
const buzz = () => navigator.vibrate?.(8);
const keysOf = list => list.map(e => e.key);
const allPicked = keys => keys.length > 0 && keys.every(k => picked.has(k));
function pick(keys, on = true) {
  for (const k of keys) picked[on ? 'add' : 'delete'](k);
  refreshCells();
}
const togglePick = keys => { pick(keys, !allPicked(keys)); buzz(); };

function openEdit() {
  if (editing) return;
  editing = true;
  undoStack.length = 0;
  document.body.classList.add('editing');
  $('#editing').hidden = $('#pickTools').hidden = false;
  openLayer(closeEdit, $('#editing'));
  refreshCells();
}
function closeEdit() {
  const pending = [...picked];
  editing = false;
  picked.clear();
  document.body.classList.remove('editing');
  $('#editing').hidden = $('#pickTools').hidden = true;
  refreshCells();
  if (pending.length) toast(`${pending.length} sin registrar`, 'Volver', () => { if (ui.tab !== 'pokedex') go('pokedex'); openEdit(); pick(pending); });
}
function renderEdit() {
  const hiddenPicks = picked.size - shown.filter(e => picked.has(e.key)).length;
  $('#pickCount').textContent = picked.size ? `${picked.size} seleccionados` : 'Nada seleccionado';
  $('#pickHint').textContent = hiddenPicks ? `${hiddenPicks} no se ven con este filtro` : 'Toca o desliza de lado';
  $('#pickAll').textContent = allPicked(keysOf(shown)) ? 'Ninguno' : `Todos (${shown.length})`;
  $('[data-apply=drop]').textContent = ui.mode === 'shiny' ? 'Quitar shiny' : 'Quitar';
  for (const b of document.querySelectorAll('[data-apply], #pickNone')) b.disabled = !picked.size;
  $('#undo').disabled = !undoStack.length;
}
const afterChange = () => { save(); ui.status === 'all' ? refreshCells() : renderGrid(); };
function applyPicks(action) {
  const kind = action === 'drop' ? ui.mode : action, before = have[kind].size;
  remember();
  for (const k of picked) setMark(kind, k, action !== 'drop');
  picked.clear();
  afterChange();
  buzz();
  const changed = Math.abs(have[kind].size - before);
  toast(`${changed} ${kind === 'shiny' ? 'shiny ' : ''}${action === 'drop' ? 'quitados' : 'añadidos'}`);
}
function undo() {
  const before = undoStack.pop();
  have.own = new Set(before.own);
  have.shiny = new Set(before.shiny);
  afterChange();
  toast('Deshecho');
}

const BATCH = {
  region: v => e => e.gen === +v,
  group: v => e => data.groups[v].includes(e.id),
  type: v => e => e.types.includes(+v),
  game: v => e => gameById.get(v).keys.has(e.key),
};
const batchKeys = (kind, v) => keysOf(inSection().filter(BATCH[kind](v)));
function openBatches() {
  const chips = (kind, items) => `<div class="wrap">${items.map(([v, label, color]) => `<button class="chip" data-batch="${kind}" data-v="${v}" ${color ? `style="--c:${color}"` : ''}>${label}</button>`).join('')}</div>`;
  openSheet(`<h2>Seleccionar por tandas</h2><p class="fine">Cada botón añade su tanda a la selección; tócalo otra vez para quitarla.</p>
    <h3>Generación</h3>${chips('region', REGIONS.map((r, i) => [i + 1, `${i + 1}.ª ${r}`]))}
    <h3>Grupo</h3>${chips('group', Object.keys(data.groups).map(g => [g, g]))}
    <h3>Lista de números o nombres</h3><div class="list"><textarea id="listText" rows="2" placeholder="1-151, 155, Pikachu" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Lista de números o nombres"></textarea><button class="solid" id="listAdd">Añadir</button></div><p class="fine" id="listNote" role="status"></p>
    <h3>Tipo</h3>${chips('type', Object.entries(TYPES).map(([id, [name, color]]) => [id, name, color]))}
    <h3>Sale en el juego</h3>${chips('game', offered().map(g => [g.id, g.name, g.color]))}
    <div class="actions"><button id="batchNone">Vaciar</button><button class="solid" data-close>Ver <span id="batchCount"></span></button></div>`);
  renderBatches();
}
function renderBatches() {
  for (const b of document.querySelectorAll('[data-batch]')) {
    const keys = batchKeys(b.dataset.batch, b.dataset.v);
    b.disabled = !keys.length;
    b.setAttribute('aria-pressed', allPicked(keys));
  }
  $('#batchCount').textContent = `${picked.size} seleccionados`;
}
const idByName = new Map(species.map(s => [nameKey(s.name), s.id]));
function readList(text) {
  const ids = new Set(), unknown = [];
  for (const part of text.split(/[,;\n]/).map(p => p.trim()).filter(Boolean)) {
    const items = /^[\d\s–-]+$/.test(part) ? part.replace(/\s*[–-]\s*/g, '-').split(/\s+/) : [part];
    for (const item of items) {
      const [from, to = from] = /^\d+(-\d+)?$/.test(item) ? item.split('-').map(Number) : [idByName.get(nameKey(item))];
      if (!species[from - 1] || !species[to - 1] || from > to) unknown.push(item);
      else for (let id = from; id <= to; id++) ids.add(id);
    }
  }
  return { ids, unknown };
}
function addList() {
  const { ids, unknown } = readList($('#listText').value), keys = keysOf(inSection().filter(e => ids.has(e.id)));
  pick(keys);
  $('#listText').value = unknown.join(', ');
  $('#listNote').textContent = `${keys.length} añadidos a la selección.${unknown.length ? ' No reconozco lo que queda en el cuadro.' : ''}`;
}
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.dataset.batch) togglePick(batchKeys(b.dataset.batch, b.dataset.v));
  else if (b?.id === 'listAdd') addList();
  else if (b?.id === 'batchNone') pick([...picked], false);
  else return;
  renderBatches();
});

const press = { paint: null, moved: false, x: 0, y: 0, cell: null };
const cellAt = (x, y) => document.elementFromPoint(x, y)?.closest('#grid .cell');
const grid = $('#grid');
grid.addEventListener('pointerdown', e => Object.assign(press, { cell: e.target.closest('.cell'), paint: null, moved: false, x: e.clientX, y: e.clientY }));
grid.addEventListener('pointermove', e => {
  if (!press.cell || !editing) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (press.paint === null) {
    if (Math.abs(dx) < 10) return;
    press.moved = true;
    press.paint = !picked.has(press.cell.dataset.k);
    grid.setPointerCapture(e.pointerId);
  }
  const steps = Math.ceil(Math.hypot(dx, dy) / 24), keys = new Set();
  for (let i = 0; i <= steps; i++) {
    const k = cellAt(press.x + dx * i / steps, press.y + dy * i / steps)?.dataset.k;
    if (k && picked.has(k) !== press.paint) keys.add(k);
  }
  Object.assign(press, { x: e.clientX, y: e.clientY });
  if (keys.size) { pick(keys, press.paint); buzz(); }
});
for (const type of ['pointerup', 'pointercancel']) grid.addEventListener(type, () => { press.cell = null; setTimeout(() => { press.moved = false; }); });
grid.addEventListener('contextmenu', e => e.preventDefault());
grid.addEventListener('click', e => {
  if (press.moved) return;
  const all = e.target.closest('[data-all]'), target = e.target.closest('.cell'), header = e.target.closest('[data-fold]');
  if (e.target.id === 'foldAll') fold(document.querySelectorAll('.region'), allFolded());
  else if (header) {
    const region = header.closest('.region');
    fold([region], header.ariaExpanded !== 'true');
    if (region.getBoundingClientRect().top < 0) region.scrollIntoView();
  } else if (all) togglePick([...all.closest('.region').querySelectorAll('.cell')].map(c => c.dataset.k));
  else if (target && editing) togglePick([target.dataset.k]);
  else if (target) openFicha(target.dataset.k, target.querySelector('img'));
});
$('#edit').onclick = openEdit;
$('#undo').onclick = undo;
$('#pickBatches').onclick = openBatches;
$('#pickAll').onclick = () => togglePick(keysOf(shown));
$('#pickInvert').onclick = () => { for (const { key } of shown) picked[picked.has(key) ? 'delete' : 'add'](key); refreshCells(); buzz(); };
$('#pickNone').onclick = () => pick([...picked], false);
$('#editing').addEventListener('click', e => { const action = e.target.closest('button')?.dataset.apply; if (action) applyPicks(action); });

// ---------- Capas y botón Atrás ----------
const layers = [];
const isOpen = el => !el.hidden && !el.classList.contains('out');
function enter(el) { clearTimeout(el.leaving); el.classList.remove('out'); el.hidden = false; }
function leave(el, ms) { el.classList.add('out'); el.leaving = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, ms); }
function openLayer(close, el) { $('#toast').classList.remove('show'); layers.push(close); el.style.zIndex = 20 + layers.length; history.pushState({ depth: layers.length }, ''); }
addEventListener('popstate', ({ state }) => { while (layers.length > (state?.depth ?? 0)) layers.pop()(); });
document.addEventListener('click', e => { if (e.target.closest('[data-close]') && !e.target.closest('.out')) history.back(); });

function openSheet(html) {
  const sheet = $('#sheet');
  sheet.querySelector('.panel').innerHTML = `<i class="grab"></i>${html}`;
  if (isOpen(sheet)) return;
  enter(sheet);
  openLayer(() => leave(sheet, 200), sheet);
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
  const sorted = [...myGames(), ...offered().filter(g => !have.games.has(g.id))];
  openSheet(`<h2>Filtros</h2>
    <h3>Mostrar</h3><div class="wrap">${chip('section', 'species', 'Especies')}${chip('section', 'forms', 'Formas y variantes')}</div>
    <h3>Generación</h3><div class="wrap">${REGIONS.map((r, i) => chip('region', i + 1, `${i + 1}.ª ${r}`)).join('')}</div>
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
  if (mode) filter({ mode });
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
  if (editing) history.back();
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== tab;
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-current', b.dataset.tab === tab);
  document.body.dataset.tab = tab;
  ({ pokedex: refresh, juegos: renderGames, progreso: renderProgress })[tab]();
  scrollTo(0, scrolls[tab] ?? 0);
}
$('#nav').addEventListener('click', e => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab === ui.tab) scrollTo({ top: 0, behavior: 'smooth' });
  else if (tab) go(tab);
});
document.addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) go(to); });
function showInGrid(change) { clearFilters(change); scrolls.pokedex = 0; go('pokedex'); }

// ---------- Juegos ----------
const speciesIn = g => [...specials, ...species].filter(s => g.keys.has(s.key));
function renderGames() {
  const all = offered(), list = all.filter(g => ui.games === 'all' || have.games.has(g.id) === (ui.games === 'have'));
  const byGen = Map.groupBy(list, g => g.gen);
  $('#juegos').innerHTML = `<header class="hero"><div><h1>Juegos</h1><p><b>${have.games.size}</b> de ${all.length}, con expansiones</p></div>
    <div class="bar big"><i style="width:${have.games.size / all.length * 100}%"></i></div></header>
    <div class="tools"><div class="chips">${['all', 'have', 'miss'].map(k => `<button class="chip" data-games="${k}" aria-pressed="${ui.games === k}">${STATUS[k]}</button>`).join('')}</div></div>
    ${[...byGen].map(([gen, items]) => `<h2>${gen ? generation(gen) : 'En el móvil'}</h2><div class="shelf">${items.map(gameCard).join('')}</div>`).join('') || '<div class="empty"><b>Aún no hay juegos aquí</b><p>Toca el círculo de los que tengas.</p></div>'}`;
}
const gameCard = g => {
  const list = speciesIn(g), n = count(list, 'own'), on = have.games.has(g.id);
  return `<article class="game${on ? ' on' : ''}" style="--c:${g.color}" data-game="${g.id}">
    <img src="${cover(g)}" loading="lazy" decoding="async" alt="" draggable="false"><button class="tick" aria-pressed="${on}" aria-label="Tengo ${g.name}">${icon('check')}</button>
    <div><small>${g.of ? 'Expansión' : g.console}</small><b>${g.name}</b><span class="bar"><i style="width:${n / list.length * 100}%"></i></span><small>${n} de ${list.length}</small></div></article>`;
};
function toggleGame(id) {
  const before = offered();
  have.games[have.games.has(id) ? 'delete' : 'add'](id);
  save();
  buzz();
  const after = offered(), gone = before.find(g => !after.includes(g));
  if (gone) toast(`${gone.name} se oculta: es la pareja de ${gameById.get(id).name}`);
}
$('#juegos').addEventListener('click', e => {
  const chip = e.target.closest('[data-games]'), card = e.target.closest('.game');
  if (chip) { ui.games = chip.dataset.games; renderGames(); }
  else if (card && e.target.closest('.tick')) { toggleGame(card.dataset.game); renderGames(); }
  else if (card) openGame(card.dataset.game);
});
const COUNTED = {
  go: 'Cuenta los que ya han salido en Pokémon GO, a 17 de diciembre de 2026. Algunos solo aparecen en eventos, incursiones o ciertos países.',
  pokopia: 'Solo cuenta estos tres, para no destriparte el resto del juego.',
};
function openGame(id) {
  const g = gameById.get(id), list = speciesIn(g), missing = list.filter(s => !have.own.has(s.key)), on = have.games.has(id);
  openSheet(`<div class="gamehead" style="--c:${g.color}"><img src="${cover(g)}" alt=""><small>${g.of ? `Expansión, ${g.console}` : g.console}</small><h2>${g.name}</h2></div>
    <button class="owned${on ? ' on' : ''}" data-own="${id}">${icon('check')}${on ? 'Lo tengo' : 'No lo tengo'}</button>
    <p class="lead">${missing.length ? `Te faltan <b>${missing.length}</b> de los ${list.length} que se consiguen aquí.` : `Tienes los ${list.length} que se consiguen aquí.`}</p>
    <div class="strip">${missing.slice(0, 24).map(s => `<button data-open="${s.key}" aria-label="${s.name}">${picture(s.img)}</button>`).join('')}</div>
    <p class="fine">${COUNTED[id] ?? 'Cuenta lo que se captura en el juego, más evoluciones y crías. No incluye eventos ni intercambios con otras ediciones.'}</p>
    <div class="actions"><button data-see="all">Ver todos</button><button class="solid" data-see="miss">Ver los que faltan</button></div>`);
  $('#sheet').onclick = e => {
    const { own, open, see } = e.target.closest('button')?.dataset ?? {};
    if (own) { toggleGame(own); renderGames(); if (!ficha.hidden) renderWhere(); openGame(own); }
    if (open && !isOpen(ficha)) openFicha(open);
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
    <h2>Generaciones</h2><div class="card">${REGIONS.map((r, i) => line(`${i + 1}.ª ${r}`, species.filter(s => s.gen === i + 1), `data-region="${i + 1}"`)).join('')}</div>
    <h2>Formas y variantes</h2><div class="card">${Object.entries(GROUPS).map(([g, name]) => line(name, forms.filter(f => f.group === g), `data-forms="${g}"`)).join('')}</div>
    <h2>Copia de seguridad</h2><div class="card pad"><p>Todo se guarda solo en este móvil. Si borras los datos del navegador, se pierde: guarda una copia fuera, por ejemplo en Drive.</p>
      <p class="fine">${lastBackup ? `Última copia: ${new Date(lastBackup).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Aún no has guardado ninguna copia.'}${backupDue() ? ' Tienes cambios sin copiar.' : ''}</p>
      ${navigator.canShare?.(sharedBackup()) ? '<button class="solid wide" id="share">Enviar a Drive u otra app</button>' : ''}
      <div class="actions"><button id="import">Recuperar</button><button id="export">Guardar copia</button></div></div>
    <h2>Sin conexión</h2><div class="card pad"><div id="pack"></div></div>
    ${installPrompt ? '<button class="solid wide" id="install">Instalar en el móvil</button>' : ''}
    <p class="fine about">Vitrina es un proyecto personal no oficial, sin relación con Nintendo, Game Freak, Creatures ni The Pokémon Company, dueños de los personajes, imágenes y modelos.
      Datos e imágenes: PokéAPI. Modelos 3D: archivo de Lilothestitch16 en GitHub. Portadas: libretro-thumbnails, WikiDex y GameTDB. Pokémon GO: One More Catch. Reducción de imágenes: wsrv.nl.</p>`;
  renderPack();
}
$('#progreso').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.region) { ui.mode = 'own'; showInGrid({ region: +b.dataset.region }); }
  else if ('forms' in b.dataset) { ui.mode = 'own'; showInGrid({ section: 'forms', group: b.dataset.forms }); }
  else if (b.dataset.ring) { ui.mode = b.dataset.ring; showInGrid({ status: 'have' }); }
  else if ('here' in b.dataset) have.games.size ? (ui.mode = 'own', showInGrid({ status: 'here' })) : go('juegos');
  else if (b.id === 'choosepack') $('#packfile').click();
  else if (b.id === 'downloadpack') downloadPack();
  else if (b.id === 'pausepack') downloader?.pause();
  else if (b.id === 'forgetkey') { localStorage.removeItem(KEY); renderPack(); }
  else if (b.id === 'export') exportBackup();
  else if (b.id === 'share') shareBackup();
  else if (b.id === 'import') $('#file').click();
  else if (b.id === 'install') { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; renderProgress(); }
});

// ---------- Paquete con todo el contenido ----------
// La clave va aparte de la colección para que no acabe en la copia de seguridad.
const KEY = 'vitrina-clave';
let installing = null, downloader = null;
const amount = bytes => (bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toLocaleString('es', { maximumFractionDigits: 1 })} GB`);
async function renderPack() {
  const box = $('#pack');
  if (!box) return;
  if (installing !== null) {
    if (!box.querySelector('.big')) box.innerHTML = `<p class="fine"></p><span class="bar big"><i></i></span>${downloader ? '<div class="actions"><button id="pausepack">Pausar</button></div>' : ''}`;
    box.querySelector('p').textContent = `${downloader ? 'Descargando' : 'Guardando'}, ${Math.round(installing * 100)} %. Deja la app abierta.`;
    box.querySelector('i').style.width = `${installing * 100}%`;
    return;
  }
  const { installed, partial } = await import('./pack.js'), [size, half] = await Promise.all([installed(), partial()]);
  if (installing !== null) return;
  const key = localStorage.getItem(KEY), solid = size && !half ? '' : ' class="solid"';
  box.innerHTML = `<p class="fine">${size ? `Todo está en el móvil (${amount(size)}): imágenes, 3D, gritos y portadas. No se pide nada a ninguna web.`
    : 'Descarga las imágenes, el 3D, los gritos y las portadas de golpe (459 MB, mejor con wifi) y la app dejará de pedirlos a otras webs.'}</p>
    ${half ? `<p class="fine">Hay una descarga a medias: ${amount(half)} guardados.</p>` : ''}
    ${key ? '' : `<form id="keyform"><input id="key" type="password" autocomplete="off" placeholder="Clave de GitHub" aria-label="Clave de GitHub"></form>
      <p class="fine">Solo se pide una vez y se queda en este móvil.</p>`}
    <div class="actions"><button id="choosepack">Elegir archivo</button><button id="downloadpack"${solid}>${half ? 'Seguir' : size ? 'Volver a descargar' : 'Descargar todo'}</button></div>
    ${key ? '<button class="fine" id="forgetkey">Olvidar la clave</button>' : ''}`;
}
/** Muestra el avance de `task`, que deja el paquete en su sitio, y pide al service worker que lo use. */
async function installWith(task) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return toast('Cierra la app y vuelve a abrirla para guardar el paquete');
  installing = 0;
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  let painted = 0, text = 'Todo guardado en el móvil';
  try {
    const running = task((done, total) => {
      installing = done / total;
      if (performance.now() - painted > 200) { painted = performance.now(); renderPack(); }
    });
    renderPack();
    await running;
    const { port1, port2 } = new MessageChannel(), ready = new Promise(done => { port1.onmessage = done; });
    worker.postMessage('pack', [port2]);
    await ready;
    await caches.delete('vitrina-media');
  } catch (e) { text = e.name === 'QuotaExceededError' ? 'No queda espacio en el móvil' : e.message; }
  installing = downloader = null;
  awake?.release();
  renderPack();
  toast(text);
}
$('#packfile').addEventListener('change', ({ target }) => {
  const file = target.files[0];
  target.value = '';
  if (file) installWith(async onProgress => (await import('./pack.js')).install(file, onProgress));
});
function downloadPack() {
  const key = localStorage.getItem(KEY) ?? $('#key').value.trim();
  if (!key) { $('#key').focus(); return toast('Pega primero la clave de GitHub'); }
  installWith(onProgress => new Promise((done, failed) => {
    const worker = new Worker('download.js'), end = (settle, value) => { worker.terminate(); settle(value); };
    downloader = { pause: () => end(failed, new Error('Descarga en pausa')) };
    worker.onmessage = ({ data }) => {
      if (data.error) return end(failed, new Error(data.error));
      localStorage.setItem(KEY, key);
      if (data.ready) end(done);
      else onProgress(data.done, data.total);
    };
    worker.onerror = () => end(failed, new Error('No se ha podido descargar'));
    worker.postMessage(key);
  }));
}
$('#progreso').addEventListener('submit', e => { e.preventDefault(); downloadPack(); });

const backupFile = (ext, type) => new File([JSON.stringify({ app: 'vitrina', v: 1, ...collection() })], `vitrina-${new Date().toLocaleDateString('sv')}.${ext}`, { type });
function backedUp(text) {
  save(true);
  renderProgress();
  toast(text);
}
// Android no deja compartir .json; con .txt la copia es la misma y se recupera igual.
const sharedBackup = () => ({ files: [backupFile('txt', 'text/plain')] });
async function shareBackup() {
  try { await navigator.share(sharedBackup()); } catch (error) {
    if (error.name !== 'AbortError') toast('No se ha podido enviar: usa Guardar copia');
    return;
  }
  backedUp('Copia enviada');
}
function exportBackup() {
  const file = backupFile('json', 'application/json'), url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  backedUp('Copia guardada en Descargas');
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
    save(true);
    renderProgress();
    history.back();
    toast('Copia recuperada');
  };
});

// ---------- Ficha ----------
const ficha = $('#ficha'), canvas = $('#canvas'), poster = $('#poster');
const view = { key: '', variant: null, shiny: false, list: [], token: 0 };
let viewer, viewerReady;
const LOOK = 'vitrina-vista';
let look = localStorage.getItem(LOOK) ?? 'model';

// Los especiales no están en la Pokédex nacional y llevan consigo su texto.
const speciesOf = e => species[e.id - 1] ?? e;
const detail = (t, e) => e.text ?? t[e.id - 1];
const variantsOf = s => [
  { ...s, label: s.label || 'Normal' }, ...(formsOf.get(s.id) ?? []),
  ...(data.views[s.id] ?? []).map(([label, img, model, types]) => ({ key: null, id: s.id, name: s.name, label, img, model, types, gen: s.gen })),
];

function openFicha(key, from) {
  const wasOpen = isOpen(ficha);
  if (!wasOpen) view.list = shown.some(e => e.key === key) && ui.tab === 'pokedex' ? shown.map(e => e.key) : species.map(s => s.key);
  const swap = () => {
    if (from) from.style.viewTransitionName = '';
    enter(ficha);
    document.body.classList.add('locked');
    renderFicha(key, ui.mode === 'shiny');
    if (from) poster.style.viewTransitionName = 'mon';
  };
  if (!wasOpen) openLayer(closeFicha, ficha);
  if (from && document.startViewTransition) {
    from.style.viewTransitionName = 'mon';
    const transition = document.startViewTransition(swap);
    transition.ready.catch(() => {}); // Con la pantalla oculta no hay animación, pero la ficha se abre.
    transition.finished.finally(() => { poster.style.viewTransitionName = ''; });
  } else swap();
}
function closeFicha() {
  view.token++;
  viewer?.clear();
  leave(ficha, 180);
  document.body.classList.remove('locked');
  if (ui.tab === 'pokedex') refreshCells(); else go(ui.tab);
}

function renderFicha(key, shiny = view.shiny) {
  const e = entries.get(key), s = speciesOf(e);
  view.key = key;
  $('#info').innerHTML = `<div class="name"><div><small>${s.id ? num(s.id) : 'Ocasión especial'}</small><h1>${s.name}</h1><p id="genus"></p></div><div id="types"></div></div>
    <div class="variants">${variantsOf(s).length > 1 ? variantsOf(s).map((v, i) => `<button data-variant="${i}">${picture(v.img, shiny)}<span>${v.label}</span></button>`).join('') : ''}</div>
    <p id="flavor"></p><dl id="body"></dl><h2>Curiosidades</h2><ul id="facts"></ul>${evolutionLine(s)}<h2>Dónde conseguirlo</h2><div class="where" id="where"></div><h2>Estadísticas base</h2><div id="stats"></div>`;
  ficha.scrollTop = 0;
  $('#info .variants').hidden = variantsOf(s).length < 2;
  loadTexts().then(t => {
    if (view.key !== key) return;
    const [flavor, genus, , , stats = []] = detail(t, s), facts = t.facts[s.id - 1] ?? [];
    $('#genus').textContent = genus;
    $('#flavor').textContent = flavor;
    renderBody(t);
    $('#facts').innerHTML = facts.map(f => `<li>${f}</li>`).join('');
    $('#facts').previousElementSibling.hidden = !facts.length;
    $('#stats').innerHTML = stats.map((n, i) => `<div><span>${STATS[i]}</span><b>${n}</b><span class="bar"><i style="width:${Math.min(100, n / 1.8)}%"></i></span></div>`).join('');
    $('#stats').previousElementSibling.hidden = !stats.length;
  }).catch(() => { $('#flavor').textContent = 'Sin conexión: no se ha podido cargar la descripción.'; });
  if (!view.list.includes(key)) view.list = species.map(s => s.key);
  const at = view.list.indexOf(key);
  $('#prev').disabled = at < 1;
  $('#next').disabled = at < 0 || at === view.list.length - 1;
  showVariant(variantsOf(s).findIndex(v => v.key === key), shiny);
}

const measures = (t, v) => detail(t, v)[5]?.[pokemonId(v.img)] ?? detail(t, v).slice(2, 4);
const metres = height => `${(height / 10).toLocaleString('es')} m`;
function renderBody(t) {
  const { variant: v } = view, [height, weight] = measures(t, v);
  $('#body').innerHTML = `<div><dt>Altura</dt><dd>${metres(height)}</dd></div><div><dt>Peso</dt><dd>${weight ? `${(weight / 10).toLocaleString('es')} kg` : '???'}</dd></div>${v.gen ? `<div><dt>Región</dt><dd>${REGIONS[v.gen - 1]}</dd></div>` : ''}`;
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
  const s = speciesOf(entries.get(view.key)), v = variantsOf(s)[index];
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
  $('#cry').hidden = !v.id;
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
  $('#state').hidden = key === null;
  for (const [id, kind, yes, no] of [['#have', 'own', 'Lo tengo', 'Me falta'], ['#haveShiny', 'shiny', 'Tengo el shiny', 'Sin shiny']]) {
    const on = have[kind].has(key);
    $(id).classList.toggle('on', on);
    $(id).hidden = kind === 'shiny' && Boolean(noShiny);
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
  for (const b of document.querySelectorAll('#as button')) b.setAttribute('aria-pressed', b.dataset.as === (v.model ? look : 'image'));
  $('#as [data-as=model]').disabled = !v.model;
  if (!v.model) { note.textContent = v.id ? 'Aún no hay modelo 3D' : ''; return; }
  if (look === 'image') { note.textContent = ''; return; }
  note.textContent = 'Cargando 3D';
  note.className = 'busy';
  try {
    viewerReady ??= import('./viewer.js').then(m => m.createViewer(canvas));
    viewer = await viewerReady;
    if (token !== view.token) return;
    const [height] = await loadTexts().then(t => measures(t, v), () => [0]);
    if (token !== view.token) return;
    const done = await viewer.show(v.gen, `${num(v.id)}_${v.model}`, shiny, height / 10);
    if (!done || token !== view.token) return;
    ficha.classList.add('live');
    $('#act').hidden = !viewer.animated;
    $('#size').hidden = !height;
    note.className = '';
    view.height = height;
    noteSize();
  } catch (error) {
    if (!viewer) viewerReady = null;
    if (token !== view.token || error.name === 'AbortError') return;
    note.className = '';
    note.textContent = navigator.onLine ? 'Imagen: el modelo 3D no ha cargado' : 'Imagen: sin conexión para el 3D';
  }
}

$('#as').addEventListener('click', e => {
  const as = e.target.closest('button')?.dataset.as;
  if (!as || as === look) return;
  look = as;
  localStorage.setItem(LOOK, as);
  loadStage();
});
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
const neighbour = d => view.list[view.list.indexOf(view.key) + d];
const step = d => { const key = neighbour(d); if (key) renderFicha(key); };
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);

// Deslizar a los lados cambia de Pokémon; sobre el modelo 3D, arrastrar lo gira.
const slides = [canvas, poster, $('#info')], calm = matchMedia('(prefers-reduced-motion: reduce)');
const slide = (from, to, easing) => Promise.all(slides.map(el => el.animate({ translate: [from, to] }, { duration: calm.matches ? 0 : 150, easing }).finished));
const shift = x => { for (const el of slides) el.style.translate = x ? `${x}px` : ''; };
const settle = () => { for (const el of slides) for (const a of el.getAnimations()) if (!(a instanceof CSSTransition)) a.finish(); };
let swipe = null;
ficha.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.pointerType === 'mouse') return;
  const free = e.target === canvas ? !ficha.classList.contains('live') : e.target.closest('#info') && !e.target.closest('.variants');
  swipe = free ? { x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, on: false } : null;
});
ficha.addEventListener('pointermove', e => {
  if (!swipe || !e.isPrimary) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.on) {
    if (Math.hypot(dx, dy) < 10) return;
    if (Math.abs(dx) < Math.abs(dy)) { swipe = null; return; }
    swipe.on = true;
    settle();
    const near = entries.get(neighbour(dx < 0 ? 1 : -1));
    if (near) new Image().src = thumb(near.img, view.shiny && !near.noShiny, 512);
  }
  swipe.dx = neighbour(dx < 0 ? 1 : -1) ? dx : dx / 4;
  shift(swipe.dx);
});
for (const type of ['pointerup', 'pointercancel']) ficha.addEventListener(type, async e => {
  if (!swipe || !e.isPrimary) return;
  const { dx, at, on } = swipe, d = dx < 0 ? 1 : -1, far = Math.abs(dx);
  swipe = null;
  if (!on) return;
  shift(0);
  if (type === 'pointercancel' || !neighbour(d) || far < 30 || (far < 70 && far / (e.timeStamp - at) < .2)) return slide(`${dx}px`, '0px', 'ease-out');
  await slide(`${dx}px`, `${-d * 100}%`, 'ease-in');
  if (!isOpen(ficha)) return;
  step(d);
  slide(`${d * 100}%`, '0%', 'ease-out');
});
$('#info').addEventListener('click', e => {
  const { variant, open, game } = e.target.closest('button')?.dataset ?? {};
  if (variant) showVariant(+variant, view.shiny);
  if (open && open !== view.key) renderFicha(open);
  if (game) {
    if (isOpen($('#sheet'))) history.back(); // La ficha se abrió desde un juego: se vuelve a él.
    openGame(game);
  }
});

// ---------- Arranque ----------
history.replaceState({ depth: 0 }, '');
go('pokedex');
if (unreadable) toast('No se ha podido leer tu colección', 'Recuperar copia', () => go('progreso'));
else if (backupDue() && Date.now() - (localStorage.getItem(REMINDED) ?? 0) > DAY) {
  localStorage.setItem(REMINDED, Date.now());
  toast('Tienes cambios sin copia de seguridad', 'Hacer copia', () => { go('progreso'); $('#export').scrollIntoView({ block: 'center' }); });
}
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
