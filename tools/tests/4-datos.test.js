const fs = require('fs'), path = require('path');
module.exports = async ({ is, root }) => {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data/dex.json'))), at = key => d.forms.findIndex(f => f[0] === key);
  const has = (game, id) => d.games.find(g => g[0] === game)[7].includes(id), form = (game, key) => d.games.find(g => g[0] === game)[8].includes(at(key));
  is('Solgaleo y Lunala, cada uno en su edición', ['sun', 'ultra-sun', 'moon', 'ultra-moon'].map(g => [has(g, 791), has(g, 792)]), [[true, false], [true, false], [false, true], [false, true]]);
  is('Persian solo en Eevee', [has('lets-go-pikachu', 53), form('lets-go-pikachu', 'persian-alola'), has('lets-go-eevee', 53)], [false, false, true]);
  is('Basculin de raya blanca', ['legends-arceus', 'scarlet-dlc', 'violet-dlc', 'scarlet'].map(g => form(g, 'basculin-white-striped')), [true, true, true, false]);
  is('ninguna etiqueta repite el nombre', d.dex.filter(s => s[0] === s[5]), []);
  is('Pokopia solo tiene los tres especiales', [d.games.find(g => g[0] === 'pokopia')[7], d.games.find(g => g[0] === 'pokopia')[8]], [d.specials.map(s => s.key).sort(), []]);
  is('cantidades', [d.dex.length, d.forms.length, d.games.length], [1025, 348, 45]);
};
