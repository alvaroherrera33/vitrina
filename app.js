import { setupCatch } from './catch.js';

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
const STATUS = { all: 'Todos', have: 'Tengo', miss: 'Me faltan', here: 'Puedo ya' };
const INKS = ['#b3362b', '#7a6200', '#2f6b2f', '#2457a6', '#6b3fa0', '#9a4a12', '#0e6377', '#a02c62', '#4a5560'];
const STATS = ['PS', 'Ataque', 'Defensa', 'At. Esp.', 'Def. Esp.', 'Velocidad'];
// Color de cada barra según lo alta que sea, de la primera cota que no supera.
const STAT_INKS = [[60, '#c0503c'], [90, '#a86f10'], [120, '#2f8f4e'], [Infinity, '#1d6fb8']];
const generation = n => `${n}.ª generación`;
const icon = id => `<svg><use href="#i-${id}"/></svg>`;
const GEAR = `<button class="round" data-settings aria-label="Ajustes">${icon('gear')}</button>`;
const luminance = hex => [.2126, .7152, .0722].reduce((sum, weight, i) => {
  const c = parseInt(hex.slice(2 * i + 1, 2 * i + 3), 16) / 255;
  return sum + weight * (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
}, 0);
const typeStyle = id => `--c:${TYPES[id][1]};--ink:${luminance(TYPES[id][1]) > .2 ? '#0a1215' : '#fff'}`;
const typeGrid = attrs => `<div class="typegrid">${Object.entries(TYPES).map(([id, [name]]) => `<button class="chip" ${attrs(id)} style="${typeStyle(id)}">${name}</button>`).join('')}</div>`;
const shortLabel = label => label.replace(/^(Forma de|Forma|Tipo|Motivo|Flor|Corte|Núcleo|Paldea, variedad) /, '');
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nameKey = s => plain(s).replace(/[\s.'’-]/g, '');
const num = n => String(n).padStart(4, '0');
function thumb(img, shiny, width = 210) {
  if (String(img).startsWith('https:')) return `https://wsrv.nl/?url=${encodeURIComponent(img)}&w=512&output=webp&q=88&default=${encodeURIComponent(img)}`;
  const file = `${shiny ? 'shiny/' : ''}${img}.png`;
  return `https://wsrv.nl/?url=${CDN}${file}&w=${width}&output=webp&q=90&default=${encodeURIComponent(RAW + file)}`;
}
const reduced = (source, width, q) => {
  const url = encodeURIComponent(source);
  return `https://wsrv.nl/?url=${url}&w=${width}&output=webp&q=${q}&default=${url}`;
};
const cover = g => reduced(g.cover, 360, 88);
const pokemonId = img => +img.match(/\d+/)[0];
const cry = img => `https://cdn.jsdelivr.net/gh/PokeAPI/cries@b3a9044bb839b5e3152aaa536c7b463a0fcf0140/cries/pokemon/latest/${pokemonId(img)}.ogg`;
const picture = (img, shiny, width) => `<img src="${thumb(img, shiny, width)}" loading="lazy" decoding="async" alt="" draggable="false">`;

// Si el reductor de imágenes falla, se usa el original.
document.addEventListener('error', ({ target }) => {
  const original = target.tagName === 'IMG' && target.src.startsWith('https://wsrv.nl/') && new URL(target.src).searchParams.get('default');
  if (original) target.src = original;
  else if (target.classList?.contains('logo')) target.hidden = true;
  else if (target.tagName === 'IMG') target.classList.add('gone');
}, true);

document.addEventListener('load', ({ target }) => { target.classList?.add('in'); target.classList?.remove('gone'); }, true);

// ---------- Datos ----------
const data = await fetch('data/dex.json').then(r => r.json());
const species = data.dex.map(([name, types, gen, model, , label], i) => ({ key: String(i + 1), id: i + 1, name, types, gen, model, label, img: String(i + 1) }));
const forms = data.forms.map(([key, id, label, group, img, model, types, noShiny]) =>
  ({ key, id, name: species[id - 1].name, label, group, img, model, types, noShiny, gen: species[id - 1].gen, form: true }));
const specials = data.specials.map(s => ({ ...s, id: null, group: 'special', model: null, noShiny: true }));
const entries = new Map([...specials, ...species, ...forms].map(e => [e.key, e]));
const formsOf = Map.groupBy(forms, f => f.id);
/** Luminancia relativa: por encima de .22, la tinta contrasta más que el blanco. */
const light = hex => [.2126, .7152, .0722].reduce((sum, w, i) => sum + w * (parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255) ** 2.2, 0) > .22;
const games = data.games.map(([id, name, gen, console, color, of, cover, dex, extra]) =>
  ({ id, name, gen, console, color: `#${color}`, light: light(color), of, cover, keys: new Set([...dex.map(String), ...extra.map(i => forms[i].key)]) }));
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
function save(copied = false, date = copied ? Date.now() : lastBackup) {
  unsaved = !copied;
  lastBackup = date;
  localStorage.setItem(STORE, JSON.stringify({ v: 1, ...collection(), backup: lastBackup, unsaved }));
}
const DAY = 864e5;
const since = Number(localStorage['vitrina-desde'] ??= have.own.size + have.games.size ? 0 : Date.now());
const uncopied = () => unsaved && have.own.size + have.games.size > 0;
const backupDue = () => uncopied() && Date.now() - (lastBackup || since) > 14 * DAY;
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

function matches(status = ui.status) {
  const q = nameKey(ui.q), number = /^\d+$/.test(q) && String(+q);
  const mine = status === 'here' && reachable(), game = gameById.get(ui.game);
  return inSection().filter(e => {
    const got = have[ui.mode].has(e.key);
    return (status === 'all' || (status === 'have' ? got : !got))
      && (!mine || mine.has(e.key)) && (!game || game.keys.has(e.key))
      && (!ui.region || e.gen === ui.region) && (!ui.group || e.group === ui.group) && (!ui.type || e.types.includes(ui.type))
      && (!q || (number ? String(e.id).startsWith(number) : nameKey(`${e.name} ${e.form ? e.label : ''}`).includes(q)));
  });
}

const spoken = e => `${e.id ? `${e.id}, ` : ''}${e.name}${e.form ? `, ${e.label}` : ''}${have[ui.mode].has(e.key) ? ', lo tengo' : ''}${ui.mode === 'own' && have.shiny.has(e.key) ? ', también shiny' : ''}`;
const cell = e => `<button class="cell${stateClass(e)}" data-k="${e.key}" aria-label="${spoken(e)}" ${editing ? `aria-pressed="${picked.has(e.key)}"` : ''}>${picture(e.img, ui.mode === 'shiny')}<i>${e.form ? shortLabel(e.label) : e.id ? num(e.id) : e.name}</i></button>`;
const stateClass = e => (have[ui.mode].has(e.key) ? ' on' : '') + (ui.mode === 'own' && have.shiny.has(e.key) ? ' star' : '') + (picked.has(e.key) ? ' sel' : '');

function renderGrid() {
  shown = matches();
  const bySection = Map.groupBy(shown, e => e.group ?? e.gen);
  const order = ui.section === 'species' ? [...REGIONS.map((name, i) => [i + 1, generation(i + 1), name]), ['special', 'Ocasión especial']] : Object.entries(GROUPS);
  const visible = order.filter(([id]) => bySection.has(id));
  shown = visible.flatMap(([id]) => bySection.get(id)); // Las flechas de la ficha siguen el orden de la pantalla.
  $('#foldAll').hidden = visible.length < 2;
  $('#grid').innerHTML = visible.map(([id, name, place]) => {
    const list = bySection.get(id), open = searching() || !folds.has(String(id));
    return `<section class="region" data-region="${id}"><h2><button data-fold aria-expanded="${open}">${icon('next')}<b>${name}${place ? `<small>${place}</small>` : ''}</b><span></span></button><button data-all></button></h2>
      <div class="cells" style="--rows:${Math.ceil(list.length / 5)}" ${open ? '' : 'hidden'}>${list.map(cell).join('')}</div></section>`;
  }).join('') || `<div class="empty">${emptyText()}</div>`;
  renderCounts();
}

const allFolded = () => !$('#grid [data-fold][aria-expanded=true]');
const labelFoldAll = () => { $('#foldAll').textContent = allFolded() ? 'Desplegar todo' : 'Plegar todo'; };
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
  if (ui.status === 'have' && !have[ui.mode].size) return '<b>Aún no hay nada por aquí</b><p>Pulsa Editar para registrar los que tengas.</p>';
  if (ui.status === 'miss' && matches('all').length) return '<b>¡Los tienes todos!</b><p>No te falta ninguno de los que estás mirando.</p>';
  if (ui.status === 'here' && matches('miss').length) return '<b>Nada nuevo en tus juegos</b><p>Los que te faltan aquí no salen en los juegos que has marcado.</p>';
  if (ui.status === 'here' && matches('all').length) return '<b>¡Los tienes todos!</b><p>No te falta ninguno de los que estás mirando.</p>';
  return '<b>Ningún resultado</b><p>Prueba con otro nombre o quita filtros.</p><button class="solid" data-clear>Quitar filtros</button>';
}

function renderCounts() {
  const all = inSection().filter(e => e.group !== 'special'), n = count(all, ui.mode);
  $('#total').innerHTML = `<b>${n}</b> de ${all.length} ${ui.section === 'species' ? '' : 'formas '}${ui.mode === 'shiny' ? 'shiny' : ''}`;
  $('#totalBar').style.width = `${n / all.length * 100}%`;
  const groups = Map.groupBy(inSection(), e => String(e.group ?? e.gen));
  for (const el of document.querySelectorAll('.region')) {
    const list = groups.get(el.dataset.region), total = list.length, on = count(list, ui.mode);
    el.querySelector('h2 span').textContent = `${on}/${total}`;
    el.classList.toggle('full', on === total);
    const all = el.querySelector('[data-all]');
    all.textContent = el.querySelector('.cell:not(.sel)') ? 'Todos' : 'Ninguno';
    all.ariaLabel = `${all.textContent}, ${el.querySelector('h2 b').firstChild.data}`;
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

const inShiny = () => ui.tab === 'pokedex' && ui.mode === 'shiny';
function tint() {
  document.body.classList.toggle('rare', inShiny());
  $('meta[name=theme-color]').content = inShiny() ? '#ebe6fb' : '#dff3ef';
}
function renderTools() {
  tint();
  for (const b of document.querySelectorAll('#mode button')) b.setAttribute('aria-pressed', b.dataset.mode === ui.mode);
  const active = [
    ui.section === 'forms' && ['section', 'Formas'], ui.group && ['group', GROUPS[ui.group]], ui.region && ['region', generation(ui.region)], ui.type && ['type', TYPES[ui.type][0]],
    ui.game && ['game', gameById.get(ui.game).name],
  ].filter(Boolean);
  const badge = $('#openFilters b');
  badge.hidden = !active.length;
  badge.textContent = active.length;
  // Editando no se ven el buscador ni el selector: lo que filtren sale como etiqueta.
  if (editing && ui.q) active.push(['q', 'Búsqueda']);
  if (editing && ui.status !== 'all') active.push(['status', STATUS[ui.status]]);
  $('#tokens').hidden = !active.length;
  $('#tokens').innerHTML = active.map(([k, label]) => `<button class="chip token" data-drop="${k}">${label}${icon('x')}</button>`).join('');
  $('#status').innerHTML = Object.entries(STATUS).map(([k, label]) => `<button data-status="${k}" aria-pressed="${ui.status === k}">${label}</button>`).join('');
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
  renderTools();
  refreshCells();
}
function closeEdit() {
  const pending = [...picked];
  editing = false;
  picked.clear();
  document.body.classList.remove('editing');
  $('#editing').hidden = $('#pickTools').hidden = true;
  renderTools();
  refreshCells();
  if (pending.length) toast(`Tienes ${pending.length} ${pending.length > 1 ? 'marcados' : 'marcado'} sin guardar`, 'Seguir', () => { if (ui.tab !== 'pokedex') go('pokedex'); openEdit(); pick(pending); }, 'Descartar');
}
function renderEdit() {
  const hiddenPicks = picked.size - shown.filter(e => picked.has(e.key)).length;
  $('#pickCount').textContent = picked.size ? `${picked.size} seleccionado${picked.size === 1 ? '' : 's'}` : 'Nada seleccionado';
  $('#pickHint').textContent = hiddenPicks ? `${hiddenPicks} no se ven con este filtro` : 'Toca o desliza de lado';
  $('#pickAll').textContent = allPicked(keysOf(shown)) ? 'Deseleccionar' : 'Seleccionar todo';
  $('[data-apply=drop]').textContent = ui.mode === 'shiny' ? 'Quitar shiny' : 'Quitar';
  for (const b of document.querySelectorAll('[data-apply]')) b.disabled = !picked.size;
  $('#pickNone').hidden = !picked.size;
  $('#undo').disabled = !undoStack.length;
}
const afterChange = () => { save(); ui.status === 'all' ? refreshCells() : renderGrid(); };
const completed = kind => REGIONS.filter((_, i) => species.every(s => s.gen !== i + 1 || have[kind].has(s.key)));
/** Si lo último completa una región, el aviso que lo celebra. */
function praise(kind, before) {
  const won = completed(kind).filter(region => !before.includes(region));
  if (!won.length) return;
  navigator.vibrate?.([30, 60, 30, 60, 80]);
  return `¡${won.join(' y ')} al completo${kind === 'shiny' ? ' en shiny' : ''}!`;
}
function applyPicks(action) {
  const kind = action === 'drop' ? ui.mode : action, before = have[kind].size, done = completed(kind);
  remember();
  for (const k of picked) setMark(kind, k, action !== 'drop');
  picked.clear();
  afterChange();
  buzz();
  const changed = Math.abs(have[kind].size - before);
  toast(praise(kind, done) ?? (changed ? `${changed} ${kind === 'shiny' ? 'shiny ' : ''}${action === 'drop' ? 'quitado' : 'añadido'}${changed > 1 ? 's' : ''}` : 'Sin cambios: ya estaban así'));
}
function undo() {
  const before = undoStack.pop();
  have.own = new Set(before.own);
  have.shiny = new Set(before.shiny);
  afterChange();
  if (!ficha.hidden) renderOwned();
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
    <h3>Tipo</h3>${typeGrid(id => `data-batch="type" data-v="${id}"`)}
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
  $('#batchCount').textContent = `${picked.size} seleccionado${picked.size === 1 ? '' : 's'}`;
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
  if (header) {
    const region = header.closest('.region');
    fold([region], header.ariaExpanded !== 'true');
    if (region.getBoundingClientRect().top < 0) region.scrollIntoView();
  } else if (all) togglePick([...all.closest('.region').querySelectorAll('.cell')].map(c => c.dataset.k));
  else if (target && editing) togglePick([target.dataset.k]);
  else if (target) openFicha(target.dataset.k, target.querySelector('img'));
});
$('#foldAll').onclick = () => fold(document.querySelectorAll('.region'), allFolded());
$('#edit').onclick = openEdit;
$('#undo').onclick = undo;
$('#pickBatches').onclick = openBatches;
$('#pickAll').onclick = () => togglePick(keysOf(shown));
$('#pickInvert').onclick = () => { for (const { key } of shown) picked[picked.has(key) ? 'delete' : 'add'](key); refreshCells(); buzz(); };
$('#pickNone').onclick = () => pick([...picked], false);
$('#editing').addEventListener('click', e => { const action = e.target.closest('button')?.dataset.apply; if (action) applyPicks(action); });

// ---------- Capas y botón Atrás ----------
const layers = [];
const route = () => history.state?.route ?? ['pokedex'];
const isOpen = el => !el.hidden && !el.classList.contains('out');
function enter(el) { clearTimeout(el.leaving); el.classList.remove('out'); el.hidden = false; }
function leave(el, ms) { el.classList.add('out'); el.leaving = setTimeout(() => { el.hidden = true; el.classList.remove('out'); }, ms); }
// La edición no tapa nada; las demás capas dejan el resto inerte.
function seal() {
  const top = layers.findLast(l => l.el !== $('#editing'))?.el;
  for (const el of document.body.children) el.inert = Boolean(top) && el !== top && el.id !== 'toast' && el.tagName !== 'INPUT';
}
function openLayer(close, el) {
  $('#toast').classList.remove('show');
  layers.push({ close, el, opener: document.activeElement });
  el.style.zIndex = 20 + layers.length;
  history.pushState({ depth: layers.length, route: route() }, '');
  seal();
}
addEventListener('popstate', ({ state }) => {
  while (layers.length > (state?.depth ?? 0)) {
    const { close, opener } = layers.pop();
    seal();
    const back = [close(), opener].find(el => el?.isConnected);
    back?.focus({ preventScroll: true });
  }
  if (ui.tab !== route().at(-1)) show(route().at(-1));
  if (!state?.left) return;
  const { left, y, ...place } = state;
  history.replaceState(place, '');
  if (rewinding) return;
  $('#q').value = left.q;
  filter(left);
  scrollTo(0, y);
});
// De uno en uno: dos retrocesos a la vez se saldrían de la app.
let travel = Promise.resolve(), rewinding = false;
const rewind = (steps, then) => travel = travel.then(async () => {
  const count = steps();
  rewinding = count > 0;
  if (rewinding) await new Promise(done => { addEventListener('popstate', done, { once: true }); history.go(-count); });
  rewinding = false;
  then?.(count);
});
const goBack = () => rewind(() => Math.min(1, layers.length));
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !layers.length) return;
  e.preventDefault();
  goBack();
});
document.addEventListener('click', e => { if (e.target.closest('[data-close]') && !e.target.closest('.out')) goBack(); });

const panel = $('#sheet .panel');
function openSheet(html) {
  const sheet = $('#sheet');
  panel.innerHTML = `<i class="grab"></i>${html}`;
  panel.ariaLabel = panel.querySelector('h2').textContent;
  if (!isOpen(sheet)) {
    panel.style.translate = '';
    enter(sheet);
    panel.scrollTop = 0;
    openLayer(() => leave(sheet, 200), sheet);
  }
  panel.focus({ preventScroll: true });
}
let pull = null, pulledAt;
panel.addEventListener('pointerdown', e => {
  if (!e.target.closest('.grab, .gamehead, h2')) return;
  pull = e.clientY;
  pulledAt = e.timeStamp;
  panel.setPointerCapture(e.pointerId);
});
panel.addEventListener('pointermove', e => { if (pull !== null) panel.style.translate = `0 ${Math.max(0, e.clientY - pull)}px`; });
for (const type of ['pointerup', 'pointercancel']) panel.addEventListener(type, e => {
  if (pull === null) return;
  const moved = e.clientY - pull, far = type === 'pointerup' && (moved > 80 || moved > 24 && moved / (e.timeStamp - pulledAt) > .5);
  pull = null;
  if (far) goBack(); // La salida arranca donde se ha soltado.
  else panel.style.translate = '';
});
let toastTimer;
function toast(text, action, run, dismiss) {
  const el = $('#toast');
  el.innerHTML = `<span>${text}</span>${[action, dismiss].map(label => label ? `<button>${label}</button>` : '').join('')}`;
  el.classList.add('show');
  el.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { el.classList.remove('show'); if (!i) run(); }; });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? (action === 'Deshacer' ? 6000 : 12000) : 2600);
}

const isSet = (k, v) => `data-set="${k}" data-v="${v}" aria-pressed="${String(ui[k]) === String(v)}"`;
const found = () => {
  const extra = shown.filter(e => e.group === 'special').length;
  return `${shown.length - extra}${extra ? ` + ${extra} especiales` : ''}`;
};
function markFilters() {
  for (const c of panel.querySelectorAll('[data-set]')) c.setAttribute('aria-pressed', String(ui[c.dataset.set]) === c.dataset.v);
  for (const d of panel.querySelectorAll('details')) d.querySelector('small').textContent = d.querySelector('[aria-pressed=true]')?.textContent ?? '';
  $('#found').textContent = found();
}
function openFilters() {
  const chip = (k, v, label) => `<button class="chip" ${isSet(k, v)}>${label}</button>`;
  const section = (title, open, body) => `<details ${open ? 'open' : ''}><summary>${title} <small></small>${icon('next')}</summary>${body}</details>`;
  const sorted = [...myGames(), ...offered().filter(g => !have.games.has(g.id))];
  openSheet(`<h2>Filtros</h2>
    <h3>Mostrar</h3><div class="wrap">${chip('section', 'species', 'Especies')}${chip('section', 'forms', 'Formas y variantes')}</div>
    <h3>Tipo</h3>${typeGrid(id => isSet('type', id))}
    ${section('Generación', ui.region, `<div class="wrap">${REGIONS.map((r, i) => chip('region', i + 1, `${i + 1}.ª ${r}`)).join('')}</div>`)}
    ${section('Sale en el juego', ui.game, `<div class="covers">${sorted.map(g => `<button ${isSet('game', g.id)} class="${have.games.has(g.id) ? 'mine' : ''}" style="--c:${g.color}"><img src="${cover(g)}" loading="lazy" alt=""><span>${g.name}</span></button>`).join('')}</div>`)}
    <div class="actions"><button data-clear>Quitar todo</button><button class="solid" data-close>Ver <span id="found"></span></button></div>`);
  markFilters();
}
$('#openFilters').onclick = openFilters;
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-set]');
  if (b) {
    const { set: k, v } = b.dataset, value = k === 'region' || k === 'type' ? +v : v;
    filter({ [k]: ui[k] === value ? DEFAULTS[k] : value });
  } else if (e.target.closest('[data-clear]')) clearFilters();
  else return;
  markFilters();
});
$('#status').addEventListener('click', e => {
  const status = e.target.closest('button')?.dataset.status;
  if (status) filter({ status });
});
$('#tokens').addEventListener('click', e => {
  const drop = e.target.closest('button')?.dataset.drop;
  if (!drop) return;
  if (drop === 'q') $('#q').value = '';
  filter({ [drop]: DEFAULTS[drop] });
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
const redraw = () => ({ pokedex: refresh, juegos: renderGames, progreso: renderProgress })[ui.tab]();
function show(tab) {
  scrolls[ui.tab] = scrollY;
  ui.tab = tab;
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== tab;
  for (const b of document.querySelectorAll('#nav button')) b.setAttribute('aria-current', b.dataset.tab === tab);
  document.body.dataset.tab = tab;
  tint();
  redraw();
  scrollTo(0, scrolls[tab] ?? 0);
}
function go(tab) {
  if (tab !== ui.tab) history.pushState({ depth: 0, route: [...route(), tab] }, '');
  show(tab);
}
function openTab(tab) {
  const base = tab === 'pokedex' ? ['pokedex'] : ['pokedex', tab];
  rewind(() => layers.length + Math.max(0, route().length - base.length), () => {
    history[route().length < base.length ? 'pushState' : 'replaceState']({ depth: 0, route: base }, '');
    show(tab);
  });
}
$('#nav').addEventListener('click', e => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) travel.then(() => tab === ui.tab ? scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }) : openTab(tab));
});
document.addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) rewind(() => layers.length, () => go(to)); });
// El segundo toque de un doble toque caería en lo que acaba de aparecer debajo.
let landed = -Infinity;
document.addEventListener('click', e => { if (e.timeStamp - landed < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
function showInGrid(change) {
  if (ui.tab === 'pokedex') {
    history.replaceState({ ...history.state, left: { ...ui }, y: scrollY }, '');
    history.pushState({ depth: 0, route: [...route(), 'pokedex'] }, '');
  }
  clearFilters(change);
  go('pokedex');
  scrollTo(0, 0);
  landed = performance.now();
}

// ---------- Juegos ----------
const speciesIn = g => [...specials, ...species].filter(s => g.keys.has(s.key));
let onShelf;
const whole = name => name.replace('-', '-\u2060'); // «Z-A» no se parte.
function renderGames(keep) {
  const all = offered();
  if (!keep || !onShelf) onShelf = all.filter(g => ui.games === 'all' || have.games.has(g.id) === (ui.games === 'have'));
  const byConsole = Map.groupBy(onShelf, g => g.console), twins = games.filter(g => !all.includes(g) && !onShelf.includes(g)).length;
  $('#juegos').innerHTML = `<header class="hero"><div class="brand"><h1>Juegos</h1><p><b>${have.games.size}</b> de ${all.length}, con expansiones</p></div>${GEAR}
    <div class="bar big"><i style="width:${have.games.size / all.length * 100}%"></i></div></header>
    <div class="tools"><div class="seg">${['all', 'have', 'miss'].map(k => `<button data-games="${k}" aria-pressed="${ui.games === k}">${STATUS[k]}</button>`).join('')}</div></div>
    ${[...byConsole].map(([name, items]) => `<h2>${name}</h2><div class="shelf">${items.map(gameCard).join('')}</div>`).join('')
    || `<div class="empty"><b>${ui.games === 'have' ? 'Aún no has marcado ningún juego' : 'No te falta ningún juego'}</b><p></p><button class="solid" data-games="all">Ver todos los juegos</button></div>`}
    ${twins ? `<p class="fine about">${twins > 1 ? `No se ven ${twins} ediciones: son pareja` : 'No se ve una edición: es pareja'} de otras que ya tienes.</p>` : ''}`;
}
const gameCard = g => {
  const list = speciesIn(g), n = count(list, 'own'), on = have.games.has(g.id), base = gameById.get(g.of)?.name;
  return `<article class="game${on ? ' on' : ''}" style="--c:${g.color}" data-game="${g.id}">
    <button class="box" aria-label="${g.name}"><img src="${cover(g)}" loading="lazy" decoding="async" alt="" draggable="false"></button><button class="tick" aria-pressed="${on}" aria-label="Tengo ${g.name}">${icon('check')}</button>
    <div><b>${base ? g.name.slice(base.length + 2).trim() : whole(g.name)}</b><span class="bar"><i style="width:${n / list.length * 100}%"></i></span>${base ? `<small>Expansión de ${whole(base)}</small>` : ''}<small>${n} de ${list.length}</small></div></article>`;
};
function toggleGame(id) {
  const had = have.games.has(id);
  have.games[had ? 'delete' : 'add'](id);
  save();
  buzz();
  if (had) toast(`${gameById.get(id).name} ya no está en tus juegos`, 'Deshacer', () => restoreGame(id));
}
const openedGame = () => isOpen($('#sheet')) && $('#sheet .gamehead')?.dataset.id;
function restoreGame(id) {
  have.games.add(id);
  save();
  redraw();
  if (openedGame() === id) openGame(id);
  if (!ficha.hidden) renderWhere();
}
$('#juegos').addEventListener('click', e => {
  const chip = e.target.closest('[data-games]'), card = e.target.closest('.game');
  if (chip) { ui.games = chip.dataset.games; renderGames(); $(`[data-games=${ui.games}]`).focus({ preventScroll: true }); }
  else if (card && e.target.closest('.tick')) { const { game } = card.dataset; toggleGame(game); renderGames(true); $(`[data-game="${game}"] .tick`).focus({ preventScroll: true }); }
  else if (card) openGame(card.dataset.game);
});
const COUNTED = {
  go: 'Cuenta los que ya han salido en Pokémon GO, a 17 de diciembre de 2026. Algunos solo aparecen en eventos, incursiones o ciertos países.',
  pokopia: 'Solo cuenta estos tres, para no destriparte el resto del juego.',
};
function openGame(id) {
  const g = gameById.get(id), list = speciesIn(g), missing = list.filter(s => !have.own.has(s.key)), on = have.games.has(id);
  openSheet(`<div class="gamehead${g.light ? ' light' : ''}" data-id="${id}" style="--c:${g.color}"><img src="${cover(g)}" alt=""><small>${g.of ? `Expansión, ${g.console}` : g.console}</small><h2>${g.name}</h2></div>
    ${on ? `<p class="owned">${icon('check')}En tus juegos</p>` : `<button class="solid wide" data-own="${id}">Lo tengo</button>`}
    <p class="lead">${missing.length ? `Te faltan <b>${missing.length}</b> de los ${list.length} que se consiguen aquí.` : `Tienes los ${list.length} que se consiguen aquí.`}</p>
    ${missing.length ? `<div class="strip">${missing.slice(0, 24).map(s => `<button data-open="${s.key}" aria-label="${s.name}">${picture(s.img)}</button>`).join('')}</div>` : ''}
    <p class="fine">${COUNTED[id] ?? 'Cuenta lo que se captura en el juego, más evoluciones y crías. No incluye eventos ni intercambios con otras ediciones.'}</p>
    ${on ? `<button class="quiet" data-own="${id}">Quitar de mis juegos</button>` : ''}
    <div class="actions"><button data-see="all">Ver todos</button>${missing.length ? '<button class="solid" data-see="miss">Ver los que faltan</button>' : ''}</div>`);
  $('#sheet').onclick = e => {
    const { own, open, see } = e.target.closest('button')?.dataset ?? {};
    if (own) { toggleGame(own); renderGames(true); if (!ficha.hidden) renderWhere(); openGame(own); }
    if (open && !isOpen(ficha)) openFicha(open);
    else if (open) { goBack(); renderFicha(open); }
    if (see) rewind(() => layers.length, closed => closed && showInGrid({ mode: 'own', game: id, status: see }));
  };
}

// ---------- Progreso ----------
let installPrompt;
const settingsOpen = () => isOpen($('#sheet')) && Boolean($('#sheet #export'));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (settingsOpen()) openSettings(); });
const ring = (n, total, label, kind) => `<button class="ring ${kind}" data-ring="${kind}" style="--p:${n / total}">
  <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100"/></svg>
  <span><b>${n}</b><small>de ${total}</small></span><em>${label}</em></button>`;
function renderProgress() {
  const open = $('#progreso .forms')?.open ? ' open' : '';
  const mine = reachable(), next = species.filter(s => !have.own.has(s.key) && mine.has(s.key)).length;
  const line = (label, list, attr) => {
    const own = count(list, 'own'), rare = count(list, 'shiny');
    return `<button class="line" ${attr}><b>${label}</b><span>${own}/${list.length}${rare ? `<i>${icon('shiny')}${rare}</i>` : ''}</span><span class="bar"><i style="width:${own / list.length * 100}%"></i></span></button>`;
  };
  const plate = (name, i) => {
    const list = species.filter(s => s.gen === i + 1), rare = count(list, 'shiny');
    return `<button class="plate" data-region="${i + 1}" style="--c:${INKS[i]}"><b>${name}</b><small>${generation(i + 1)}</small>
      <span class="mosaic" aria-hidden="true">${list.map(s => `<i${have.own.has(s.key) ? ' class="on"' : ''}></i>`).join('')}</span>
      <span class="tally">${count(list, 'own')}/${list.length}${rare ? `<em>${icon('shiny')}${rare}</em>` : ''}</span></button>`;
  };
  $('#progreso').innerHTML = `<header class="hero"><div class="brand"><h1>Progreso</h1><p><b>${REGIONS.filter((_, i) => species.every(s => s.gen !== i + 1 || have.own.has(s.key))).length}</b> de ${REGIONS.length} regiones completas</p></div>${GEAR}</header>
    <div class="card rings">${ring(count(species, 'own'), species.length, 'Tengo', 'own')}${ring(count(species, 'shiny'), species.length, 'Shiny', 'shiny')}</div>
    <button class="card reach" data-here>${have.games.size
      ? `<b>${next}</b><span>te faltan y puedes conseguirlos en ${have.games.size === 1 ? 'tu juego' : `tus ${have.games.size} juegos`}</span>`
      : '<b>?</b><span>Marca tus juegos para ver qué puedes conseguir ya</span>'}${icon('next')}</button>
    <h2>Regiones</h2><div class="plates">${REGIONS.map(plate).join('')}</div>
    <details class="forms"${open}><summary>Formas y variantes${icon('next')}</summary><div class="card">${Object.entries(GROUPS).map(([g, name]) => line(name, forms.filter(f => f.group === g), `data-forms="${g}"`)).join('')}</div></details>
    <p class="fine about">Vitrina es un proyecto personal no oficial, sin relación con Nintendo, Game Freak, Creatures ni The Pokémon Company, dueños de los personajes, imágenes y modelos.
      Datos e imágenes: PokéAPI. Modelos 3D: archivo de Lilothestitch16 en GitHub. Portadas: libretro-thumbnails, WikiDex y GameTDB. Pokémon GO: One More Catch. Reducción de imágenes: wsrv.nl.</p>`;
}
$('#progreso').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.region) { ui.mode = 'own'; showInGrid({ region: +b.dataset.region }); }
  else if ('forms' in b.dataset) { ui.mode = 'own'; showInGrid({ section: 'forms', group: b.dataset.forms }); }
  else if (b.dataset.ring) { ui.mode = b.dataset.ring; showInGrid({ status: 'have' }); }
  else if ('here' in b.dataset) have.games.size ? (ui.mode = 'own', showInGrid({ status: 'here' })) : go('juegos');
});

// ---------- Ajustes ----------
let update;
const tally = (own, shiny, games) => `${own} marcado${own === 1 ? '' : 's'}, ${shiny} shiny y ${games} juego${games === 1 ? '' : 's'}`;
function openSettings() {
  const strong = uncopied() ? ' class="solid"' : '', share = navigator.canShare?.(sharedBackup());
  openSheet(`<h2>Ajustes</h2><div>
    <h3>Copia de seguridad</h3><p><b>${lastBackup ? `Última copia: ${new Date(lastBackup).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Aún no has guardado ninguna copia.'}</b>${strong && lastBackup ? ' Tienes cambios sin copiar.' : ''}</p>
    <p class="fine">Si borras los datos del navegador, tu colección se pierde. Ten una copia fuera del móvil, por ejemplo en Drive.</p>
    <div class="actions"><button id="export"${share ? '' : strong}>Guardar copia</button>${share ? `<button id="share"${strong}>Enviar copia</button>` : ''}</div>
    <button class="quiet" id="import">Recuperar una copia</button>
    <h3>Sin conexión</h3><div id="pack"></div>
    ${update || installPrompt ? `<h3>Aplicación</h3><div class="actions">${update ? '<button id="update">Actualizar a la versión nueva</button>' : ''}${installPrompt ? '<button id="install">Instalar en el móvil</button>' : ''}</div>` : ''}</div>`);
  renderPack();
}
document.addEventListener('click', e => { if (e.target.closest('[data-settings]')) openSettings(); });
$('#sheet').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'choosepack') $('#packfile').click();
  else if (b.id === 'downloadpack') downloadPack();
  else if (b.id === 'pausepack') downloader?.pause();
  else if (b.id === 'forgetkey') { localStorage.removeItem(KEY); typed = ''; renderPack(); }
  else if (b.id === 'update') update();
  else if (b.id === 'export') exportBackup();
  else if (b.id === 'share') shareBackup();
  else if (b.id === 'import') $('#file').click();
  else if (b.id === 'install') { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; openSettings(); }
});

// ---------- Paquete con todo el contenido ----------
// La clave va aparte de la colección para que no acabe en la copia de seguridad.
const KEY = 'vitrina-clave';
let installing = null, downloader = null, failure = '', typed = '';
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
  const key = localStorage.getItem(KEY);
  box.innerHTML = `<p><b>${size ? `Todo está en el móvil, ${amount(size)}.` : half ? `Descarga a medias: ${amount(half)} de 459 MB.` : 'Se ve con internet.'}</b>${size || half ? '' : ' Puedes guardar imágenes, 3D, gritos y portadas: 459 MB, mejor con wifi.'}</p>
    ${failure ? `<p class="fail" role="alert">${failure}</p>` : ''}
    <div class="actions"><button id="downloadpack">${half ? 'Seguir' : size ? 'Volver a descargar' : 'Descargar todo'}</button></div>
    <details${failure && !key ? ' open' : ''}><summary>Avanzado${icon('next')}</summary>${key ? '' : `<p class="fine" id="keyhelp">Para descargar hace falta una clave de GitHub. Se pide una sola vez y se queda en este móvil.</p>
      <form id="keyform"><input id="key" type="password" autocomplete="off" placeholder="Clave de GitHub" aria-label="Clave de GitHub" aria-describedby="keyhelp"></form>`}
      <div class="actions"><button id="choosepack">Elegir un archivo ya descargado</button></div>${key ? '<button class="quiet" id="forgetkey">Olvidar la clave</button>' : ''}</details>`;
  if (!key) box.querySelector('#key').value = typed;
}
/** Muestra el avance de `task`, que deja el paquete en su sitio, y pide al service worker que lo use. */
async function installWith(task) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return toast('Cierra la app y vuelve a abrirla para guardar el paquete');
  installing = 0;
  failure = '';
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
  } catch (e) { text = e.name === 'QuotaExceededError' ? 'No queda espacio en el móvil' : e.message; if (e.name !== 'AbortError') failure = text; }
  installing = downloader = null;
  awake?.release();
  renderPack();
  if (!failure || !$('#pack')) toast(text);
}
$('#packfile').addEventListener('change', ({ target }) => {
  const file = target.files[0];
  target.value = '';
  if (file) installWith(async onProgress => (await import('./pack.js')).install(file, onProgress));
});
function downloadPack() {
  const key = typed = localStorage.getItem(KEY) ?? $('#key').value.trim();
  if (!key) {
    $('#pack details').open = true;
    $('#keyhelp').classList.add('fail');
    return $('#key').focus();
  }
  installWith(onProgress => new Promise((done, failed) => {
    const worker = new Worker('download.js'), end = (settle, value) => { worker.terminate(); settle(value); };
    downloader = { pause: () => end(failed, new DOMException('Descarga en pausa', 'AbortError')) };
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
$('#sheet').addEventListener('submit', e => { e.preventDefault(); downloadPack(); });

const backupFile = (ext, type) => new File([JSON.stringify({ app: 'vitrina', v: 1, ...collection() })], `vitrina-${new Date().toLocaleDateString('sv')}.${ext}`, { type });
function backedUp(text) {
  save(true);
  $('#notice').hidden = true;
  if (settingsOpen()) openSettings();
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
  openSheet(`<h2>Recuperar copia</h2><p class="lead">La copia tiene ${tally(valid.own.length, valid.shiny.length, valid.games.length)}.
    Sustituye a lo que hay ahora: ${tally(have.own.size, have.shiny.size, have.games.size)}.</p>
    <div class="actions"><button data-settings>Cancelar</button><button class="solid danger" id="restore">Sustituir mi colección</button></div>`);
  $('#restore').onclick = () => {
    const before = collection(), wasSaved = !unsaved, date = lastBackup;
    const put = (kept, ...state) => { for (const k of KINDS) have[k] = new Set(kept[k]); save(...state); redraw(); };
    put(valid, true);
    $('#notice').hidden = true;
    goBack();
    toast('Copia recuperada', 'Deshacer', () => put(before, wasSaved, date));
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
    renderFicha(key, inShiny());
    ficha.focus({ preventScroll: true });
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
  if (ui.tab === 'pokedex') refreshCells(); else show(ui.tab);
  const game = openedGame();
  if (game) return void openGame(game);
  if (ui.tab !== 'pokedex') return;
  const cellOf = key => $(`#grid [data-k="${key}"]`), at = [view.key, ...view.list.slice(view.list.indexOf(view.key))].find(cellOf);
  if (at) cellOf(at).scrollIntoView({ block: 'nearest', behavior: 'instant' });
  return at && cellOf(at);
}

function renderFicha(key, shiny = view.wantsShiny) {
  const e = entries.get(key), s = speciesOf(e);
  view.key = key;
  ficha.ariaLabel = s.name;
  $('#info').innerHTML = `<div class="name"><div><small>${s.id ? num(s.id) : 'Ocasión especial'}</small><h1>${s.name}</h1><p id="genus"></p></div><div id="types"></div></div>
    <div class="variants">${variantsOf(s).length > 1 ? variantsOf(s).map((v, i) => `<button data-variant="${i}">${picture(v.img, shiny)}<span>${v.label}</span></button>`).join('') : ''}</div>
    <p id="flavor"></p><dl id="body"></dl><div id="today"></div><h2>Dónde conseguirlo</h2><div class="where" id="where"></div>${evolutionLine(s)}<h2>Curiosidades</h2><ul id="facts"></ul><h2>Estadísticas base</h2><div id="stats"></div>`;
  ficha.scrollTop = 0;
  $('#toast').classList.remove('show');
  $('#info .variants').hidden = variantsOf(s).length < 2;
  loadTexts().then(t => {
    if (view.key !== key) return;
    const [flavor, genus, , , stats = []] = detail(t, s), facts = t.facts[s.id - 1] ?? [];
    $('#genus').textContent = genus;
    $('#flavor').textContent = flavor;
    renderBody(t);
    $('#facts').innerHTML = facts.map(f => `<li>${f}</li>`).join('');
    $('#facts').previousElementSibling.hidden = !facts.length;
    $('#stats').innerHTML = stats.map((n, i) => `<div><span>${STATS[i]}</span><b>${n}</b><span class="bar"><i style="width:${Math.min(100, n / 1.8)}%;background:${STAT_INKS.find(([top]) => n < top)[1]}"></i></span></div>`).join('');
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
  const branch = id => {
    const list = children.get(id) ?? [], steps = list.map(([to, [, how]]) => `<div class="step"><div class="evo">${mon(+to)}<p>${how}</p></div>${branch(+to)}</div>`).join('');
    return list.length > 1 ? `<div class="fork" style="--n:${Math.min(3, list.length)}">${steps}</div>` : steps;
  };
  return `<h2>Evoluciones</h2><div class="tree"><div class="evo">${mon(root)}</div>${branch(root)}</div>`;
}

function showVariant(index, shiny) {
  const s = speciesOf(entries.get(view.key)), v = variantsOf(s)[index];
  Object.assign(view, { variant: v, wantsShiny: shiny, shiny: shiny && !v.noShiny, index });
  const [a, b = a] = v.types.map(t => TYPES[t][1]);
  ficha.style.setProperty('--a', a);
  ficha.style.setProperty('--b', b);
  $('#types').innerHTML = v.types.map(t => `<span class="type" style="${typeStyle(t)}">${TYPES[t][0]}</span>`).join('');
  for (const el of document.querySelectorAll('.variants button')) {
    const on = +el.dataset.variant === index;
    el.setAttribute('aria-pressed', on);
    if (on) el.parentElement.scrollTo({ left: el.offsetLeft - el.parentElement.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }
  renderWhere();
  loadTexts().then(t => view.variant === v && renderBody(t)).catch(() => {});
  $('#look').setAttribute('aria-pressed', view.shiny);
  $('#look').hidden = Boolean(v.noShiny);
  $('#cry').hidden = !v.id;
  renderOwned();
  loadStage();
}

const capture = setupCatch({
  entries, formsOf, children, evo: data.evo, games, gameById, twins: TWINS, single: new Set([...data.groups.Legendarios, ...data.groups.Singulares]),
  owns: id => have.games.has(id), logo: url => reduced(url, 320, 90), picture: (e, shiny) => thumb(e.img, shiny, 512),
  height: e => loadTexts().then(t => measures(t, e)[0], () => 0), shiny: () => view.shiny, icon, num, openLayer, enter, leave,
});

function renderWhere() {
  const { variant: v } = view;
  capture.render($('#today'), v.key, () => view.variant === v);
  const sources = games.filter(g => v.key && g.keys.has(v.key)).sort((x, y) => have.games.has(y.id) - have.games.has(x.id));
  $('#where').innerHTML = sources.map(g => `<button data-game="${g.id}" class="${have.games.has(g.id) ? 'on' : ''}" style="--c:${g.color}">${have.games.has(g.id) ? icon('check') : ''}${g.name}</button>`).join('')
    || `<p>${v.key ? 'Solo por evento, regalo o traslado desde otros juegos o aplicaciones.' : 'Es una forma temporal de combate: no se guarda en la caja.'}</p>`;
}

function renderOwned() {
  const { key, noShiny } = view.variant, variants = variantsOf(speciesOf(entries.get(view.key)));
  $('#state').hidden = key === null;
  $('#haveShiny').hidden = Boolean(noShiny);
  $('#have').ariaPressed = have.own.has(key);
  $('#haveShiny').ariaPressed = have.shiny.has(key);
  for (const el of document.querySelectorAll('.variants button')) el.classList.toggle('on', have.own.has(variants[el.dataset.variant].key));
  for (const el of document.querySelectorAll('.tree [data-open]')) el.classList.toggle('on', have.own.has(el.dataset.open));
}
/** Misma regla que el modo edición: se aplica con `setMark` y se puede deshacer. */
function toggleMark(kind) {
  const { key } = view.variant, { name, form, label } = entries.get(key), on = !have[kind].has(key);
  const who = form ? `${name} (${label})` : name, done = completed(kind);
  remember();
  setMark(kind, key, on);
  afterChange();
  renderOwned();
  buzz();
  toast(praise(kind, done) ?? `${kind === 'shiny' ? `Shiny de ${who}` : who} ${on ? 'registrado' : 'quitado'}`, 'Deshacer', undo);
}
$('#have').onclick = () => toggleMark('own');
$('#haveShiny').onclick = () => toggleMark('shiny');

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
addEventListener('keydown', ({ key, altKey }) => { const d = !altKey && { ArrowLeft: -1, ArrowRight: 1 }[key]; if (d && layers.at(-1)?.el === ficha) step(d); });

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
  if (variant) showVariant(+variant, view.wantsShiny);
  if (open && open !== view.key) { renderFicha(open); ficha.focus({ preventScroll: true }); }
  if (game) {
    if (isOpen($('#sheet'))) goBack(); // La ficha se abrió desde un juego: se vuelve a él.
    openGame(game);
  }
});

// ---------- Arranque ----------
history.scrollRestoration = 'manual';
if (history.state?.depth) history.go(-history.state.depth); else history.replaceState({ depth: 0, route: route() }, '');
show(route().at(-1));
if (unreadable) toast('No se ha podido leer tu colección', 'Recuperar copia', openSettings);
else if (backupDue() && Date.now() - (localStorage.getItem(REMINDED) ?? 0) > DAY) {
  localStorage.setItem(REMINDED, Date.now());
  $('#notice').hidden = false;
}
$('#notice').addEventListener('click', e => { if (e.target.closest('button')) $('#notice').hidden = true; });
new ResizeObserver(([{ target }]) => document.body.style.setProperty('--tools', `${target.offsetHeight}px`)).observe($('#pokedex .tools'));
navigator.storage?.persist?.();
(window.requestIdleCallback ?? setTimeout)(() => loadTexts().catch(() => {}));

if ('serviceWorker' in navigator) {
  const registration = await navigator.serviceWorker.register('sw.js');
  const offer = worker => {
    if (!worker || !navigator.serviceWorker.controller) return;
    update = () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      worker.postMessage('update');
    };
    toast('Hay una versión nueva', 'Actualizar', update);
  };
  offer(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker.addEventListener('statechange', () => worker.state === 'installed' && offer(worker));
  });
}
