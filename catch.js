// «Cómo capturarlo hoy»: qué opciones hay, la tarjeta de la ficha y la pantalla del lugar.

// En orden de facilidad, con la frase que acompaña al nombre.
const METHODS = new Map([
  ['Regalo', 'de regalo'], ['Salvaje', 'salvaje'], ['Surf', 'haciendo Surf'], ['Pesca', 'pescando'], ['Caña vieja', 'con la Caña vieja'],
  ['Caña buena', 'con la Caña buena'], ['Supercaña', 'con la Supercaña'], ['Golpe Roca', 'con Golpe Roca'], ['Árbol de miel', 'en un árbol de miel'],
  ['Salvaje dimensional', 'salvaje en el espacio dimensional'], ['Subsuelo', 'en el Subsuelo'], ['Huevo de regalo', 'en un huevo de regalo'],
  ['Fósil', 'a partir de un fósil'], ['Intercambio con un personaje', 'por intercambio con un personaje'], ['Encuentro fijo', 'en un encuentro fijo'],
  ['Regalo con otra partida', 'de regalo'], ['Encuentro con otra partida', 'en un encuentro fijo'],
  ['Aparición masiva', 'en aparición masiva'], ['Salvaje en el cielo', 'salvaje en el cielo'], ['Premio del casino', 'como premio del casino'], ['Incursión Dinamax', 'en incursión Dinamax'],
  ['Teraincursión', 'en teraincursión'], ['Errante', 'errante'], ['Aventuras Dinamax', 'en Aventuras Dinamax'],
  ['Distorsión espacio-temporal', 'en una distorsión espacio-temporal'],
]);
const ORDER = [...METHODS.keys()];
const ON_WATER = new Set(['Surf', 'Pesca', 'Caña vieja', 'Caña buena', 'Supercaña']);
const WET_SCENES = new Set(['costa', 'lago', 'cueva', 'pantano']);
const SAVED = new Set(['Regalo con otra partida', 'Encuentro con otra partida']);
const NO_EGGS = new Set(['lets-go-pikachu', 'lets-go-eevee', 'legends-arceus', 'legends-za', 'legends-za-dlc']);
const REGIONS = { kanto: 'Kanto', galar: 'Galar', hisui: 'Hisui', sinnoh: 'Sinnoh', paldea: 'Paldea', noroteo: 'Noroteo', arandano: 'Arándano', kalos: 'Kalos' };
const REGIONAL = { alola: 'Alola', galar: 'Galar', hisui: 'Hisui', paldea: 'Paldea' };

let loading;
const loadCatch = () => loading ??= fetch('data/catch.json').then(r => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}).catch(error => { loading = null; throw error; });

export function setupCatch({ entries, formsOf, children, evo, games, gameById, twins, single, owns, logo, picture, height, shiny, icon, num, openLayer, enter, leave }) {
  const mine = option => option.games.some(g => owns(g.id));
  const rank = option => ORDER.indexOf(option.methods[0].name);

  /** Una opción por juego, con los gemelos de entradas iguales juntos, de más a menos fácil. */
  function gameOptions(catalog, key, list) {
    const found = list.flatMap(game => catalog.games[game.id]?.[key] ? [{ game, entry: catalog.games[game.id][key] }] : []);
    const paired = Map.groupBy(found, ({ game, entry }) => {
      const family = game.of || game.id;
      return [[family, twins.get(family)].sort()[0], Boolean(game.of), JSON.stringify(entry)].join();
    });
    return [...paired.values()].map(group => ({
      games: group.map(f => f.game),
      methods: group[0].entry.map(([method, low, high, places]) => ({ name: catalog.methods[method], low, high, places: places.map(i => catalog.places[i]),
        save: SAVED.has(catalog.methods[method]) && catalog.saves[group[0].game.id][key] }))
        .sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name)),
    })).sort((a, b) => mine(b) - mine(a) || rank(a) - rank(b) || b.methods[0].places.length - a.methods[0].places.length
      || games.indexOf(b.games[0]) - games.indexOf(a.games[0]));
  }

  const kin = (id, region) => formsOf.get(id)?.find(f => f.group === region)?.key ?? String(id);
  const descendants = id => (children.get(id) ?? []).flatMap(([to]) => [+to, ...descendants(+to)]);

  /** Qué capturar para tener `key`: él mismo, un antepasado que evolucione o un descendiente que críe. */
  function findWay(catalog, key) {
    const options = (target, allowed = () => true) => gameOptions(catalog, target, games.filter(g => g.keys.has(key) && allowed(g)));
    const direct = options(key);
    if (direct.length) return { key, options: direct };
    const { id, form, group } = entries.get(key);
    if (!id || (form && !REGIONAL[group])) return null;
    const steps = [];
    for (let child = id, region = group; evo[child]; child = evo[child][0]) {
      const [from, how] = evo[child], ways = how.split(' / ');
      const way = ways.find(w => w.startsWith(`${REGIONAL[region]}: `)) ?? ways[0];
      region ??= Object.keys(REGIONAL).find(r => way.startsWith(`${REGIONAL[r]}: `));
      const prefix = `${REGIONAL[region]}: `;
      steps.unshift([entries.get(String(child)).name, way.startsWith(prefix) ? way.slice(prefix.length) : way]);
      const source = kin(from, region), found = options(source);
      if (found.length) return { key: source, options: found, evolve: steps };
    }
    if (form || single.has(id)) return null;
    for (const child of descendants(id)) {
      const found = options(String(child), g => !NO_EGGS.has(g.id));
      if (found.length) return { key: String(child), options: found, breed: steps };
    }
    return null;
  }

  function spot(catalog, option, method, place) {
    const [home, fallback] = catalog.regions[option.games[0].id], scene = catalog.scenes[place?.[1] ?? fallback], region = place?.[2] ?? home;
    return { option, method, region, title: place?.[0] ?? REGIONS[region], scene: ON_WATER.has(method.name) && !WET_SCENES.has(scene) ? 'lago' : scene };
  }
  /** Hasta tres lugares distintos: primero el mejor de cada opción. */
  function pickSpots(catalog, options) {
    const all = options.flatMap(option => option.methods
      .flatMap(method => (method.places.length ? method.places : [null]).map(place => spot(catalog, option, method, place)))
      .map((s, turn) => ({ ...s, turn }))).sort((a, b) => a.turn - b.turn);
    return [...Map.groupBy(all, s => s.title).values()].slice(0, 3).map(([first]) => first);
  }

  const nameOf = key => {
    const { name, form, group, label } = entries.get(key);
    return !form ? name : REGIONAL[group] ? `${name} de ${REGIONAL[group]}` : `${name} (${label})`;
  };
  const gameName = option => option.games.map(g => (gameById.get(g.of) ?? g).name).join(' y ');
  const expansion = ({ games: [g] }) => {
    if (!g.of) return '';
    const title = g.name.slice(gameById.get(g.of).name.length + 2).trim();
    return `<small>${title.includes('xpansión') ? title : `Expansión: ${title}`}</small>`;
  };
  const logos = (catalog, option) => [...new Set(option.games.map(g => catalog.logos[g.id]).filter(Boolean))] // Los Let's Go comparten imagen.
    .map(url => `<img class="logo" src="${logo(url)}" alt="" draggable="false">`).join('');
  const played = (catalog, option) => `<p class="played">${logos(catalog, option)}<b>${gameName(option)}${expansion(option)}</b></p>`;
  const levels = ({ low, high }) => low === high ? `${low}` : `${low}–${high}`;
  const elsewhere = ({ places }) => places.length > 1 ? `Y en ${places.length - 1} sitio${places.length > 2 ? 's' : ''} más` : '';
  const also = ({ option, method }) => {
    const other = option.methods.find(m => m !== method);
    return other ? `También: ${other.name[0].toLowerCase()}${other.name.slice(1)}${other.places[0] ? ` en ${other.places[0][0]}` : ''}` : '';
  };
  const needs = ({ save }) => save ? `Necesitas partida guardada de ${save}` : '';
  const backdrop = ({ scene, option }) => `--photo:url(img/lugares/${scene}.webp);--c:${option.games[0].color}`;

  function lead({ key, evolve, breed }) {
    if (!evolve && !breed) return '';
    const what = evolve ? `Captura a ${nameOf(key)} y evoluciónalo` : `Cría a un ${nameOf(key)}${breed.length ? ' y haz evolucionar a la cría' : ''}`;
    return `<p class="via"><b>${what}</b>${(evolve ?? breed).map(([name, how]) => `<span>${name}: ${how}</span>`).join('')}</p>`;
  }

  function card(catalog, way, best) {
    const rest = way.options.filter(o => o !== best.option);
    const row = option => {
      const [method] = option.methods, [place] = method.places;
      return `<li style="--c:${option.games[0].color}">${played(catalog, option)}<p>${mine(option) ? `${icon('check')}` : ''}${[method.name, `Nivel ${levels(method)}`, place?.[0], elsewhere(method).toLowerCase(), needs(method)].filter(Boolean).join(' · ')}</p></li>`;
    };
    return `<h2>Cómo capturarlo hoy</h2><article class="spot" style="${backdrop(best)}">${lead(way)}${played(catalog, best.option)}
      <h3>${best.title}</h3><p>Nivel ${levels(best.method)} · ${best.method.name}</p>
      ${[needs(best.method), elsewhere(best.method), also(best)].filter(Boolean).map(text => `<p>${text}</p>`).join('')}
      ${mine(best.option) ? `<p class="mine">${icon('check')}En tus juegos</p>` : ''}<button data-see>Ver el lugar</button></article>
      ${rest.length ? `<details><summary>${rest.length > 1 ? `Otras ${rest.length} opciones` : 'Otra opción'}${icon('next')}</summary><ul>${rest.map(row).join('')}</ul></details>` : ''}`;
  }

  // ---------- Pantalla del lugar ----------
  const $ = s => document.querySelector(s);
  const layer = $('#catch'), canvas = $('#sceneCanvas'), mon = $('#sceneMon'), note = $('#sceneNote'), tabs = $('#sceneTabs');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let sceneReady, turn = 0;

  const paint = (done, model, message = '') => {
    layer.classList.toggle('live', done);
    mon.hidden = done && Boolean(model);
    note.textContent = message;
    note.className = message === 'Cargando 3D' ? 'busy' : '';
  };

  function open(catalog, way, spots) {
    const target = entries.get(way.key), rare = shiny() && !target.noShiny;
    let model = target.model ? `${num(target.id)}_${target.model}` : null;
    const goal = way.evolve ? `, para tener a ${way.evolve.at(-1)[0]}` : way.breed ? ', para criar' : '';

    async function select(index, change) {
      const token = ++turn, s = spots[index];
      for (const b of tabs.children) b.setAttribute('aria-pressed', +b.dataset.spot === index);
      const write = () => {
        layer.classList.remove('swap');
        layer.style.cssText += backdrop(s);
        $('#sceneHow').textContent = `${nameOf(way.key)} ${METHODS.get(s.method.name)}${goal}`;
        $('#scenePlace').textContent = s.title;
        $('#sceneMore').textContent = needs(s.method) || elsewhere(s.method) || also(s);
        $('#sceneLevel').textContent = levels(s.method);
        $('#sceneLogos').innerHTML = logos(catalog, s.option);
        $('#sceneGame').innerHTML = `${gameName(s.option)}${expansion(s.option)}`;
      };
      if (change && !calm.matches) {
        layer.classList.add('swap');
        setTimeout(() => token === turn && write(), 480);
      } else write();
      if (!layer.classList.contains('live')) paint(false, model, 'Cargando 3D');
      try {
        sceneReady ??= import('./scene.js').then(m => m.createScene(canvas)).catch(error => { sceneReady = null; throw error; });
        const [scene, tall] = await Promise.all([sceneReady, height(target)]);
        if (token !== turn) return;
        const show = () => scene.show({ scene: s.scene, region: s.region }, { gen: target.gen, model, height: tall / 10, shiny: rare, still: calm.matches });
        const done = await show().catch(error => {
          if (token !== turn || !model) throw error;
          model = null; // Sin modelo se enseña el lugar, con la ilustración de la ficha encima.
          return show();
        });
        if (token === turn) paint(done, model);
      } catch {
        if (token === turn) paint(false, model, navigator.onLine ? 'El 3D no ha cargado' : 'Sin conexión para el 3D');
      }
    }

    mon.src = picture(target, rare);
    mon.alt = nameOf(way.key);
    tabs.hidden = spots.length < 2;
    tabs.innerHTML = spots.map((s, i) => `<button data-spot="${i}">${s.title.split(' (')[0]}</button>`).join('');
    tabs.onclick = e => {
      const b = e.target.closest('button');
      if (b && b.ariaPressed !== 'true') select(+b.dataset.spot, true);
    };
    layer.classList.remove('live', 'swap');
    enter(layer);
    openLayer(() => {
      turn++;
      sceneReady?.then(scene => scene.stop(), () => {});
      leave(layer, 180);
    }, layer);
    layer.focus({ preventScroll: true });
    select(0);
  }

  return {
    /** Pinta la sección en `box`; `current` dice si la ficha sigue en el mismo Pokémon. */
    async render(box, key, current) {
      box.innerHTML = '';
      if (!key) return;
      const catalog = await loadCatch().catch(() => null);
      if (!catalog || !current()) return;
      const way = findWay(catalog, key);
      if (!way) {
        const { id, form } = entries.get(key);
        if (id) box.innerHTML = `<h2>Cómo capturarlo hoy</h2><p>${form ? 'No hay un lugar anotado para esta forma. Debajo tienes los juegos en los que está.' : 'No se captura en los juegos que se venden hoy: solo llega por eventos o desde otro juego.'}</p>`;
        return;
      }
      const spots = pickSpots(catalog, way.options);
      box.innerHTML = card(catalog, way, spots[0]);
      box.querySelector('[data-see]').onclick = () => open(catalog, way, spots);
    },
  };
}
