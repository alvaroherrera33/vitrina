const fs = require('fs'), path = require('path');
module.exports = async ({ is, root }) => {
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data/dex.json'))), at = key => d.forms.findIndex(f => f[0] === key);
  const has = (game, id) => d.games.find(g => g[0] === game)[7].includes(id), form = (game, key) => d.games.find(g => g[0] === game)[8].includes(at(key));
  is('Solgaleo y Lunala, cada uno en su edición', ['sun', 'ultra-sun', 'moon', 'ultra-moon'].map(g => [has(g, 791), has(g, 792)]), [[true, false], [true, false], [false, true], [false, true]]);
  is('Persian solo en Eevee', [has('lets-go-pikachu', 53), form('lets-go-pikachu', 'persian-alola'), has('lets-go-eevee', 53)], [false, false, true]);
  is('Basculin de raya blanca', ['legends-arceus', 'scarlet-dlc', 'violet-dlc', 'scarlet'].map(g => form(g, 'basculin-white-striped')), [true, true, true, false]);
  is('Rojo Fuego y Verde Hoja, sin lo que nunca se pudo capturar', ['firered', 'leafgreen'].map(g => [179, 190, 204, 213, 216, 228, 234, 235, 251].filter(id => has(g, id))), [[], []]);
  is('nada que venga de otro disco o juego', [['ruby', 251], ['emerald', 251], ['ruby', 385], ['diamond', 490], ['crystal', 251]].map(([g, id]) => has(g, id)), [false, false, false, false, true]);
  is('Ondulagua, Ferroverdor y Gimmighoul andante no se capturan', [has('scarlet-dlc', 1009), has('violet-dlc', 1010), form('scarlet', 'gimmighoul-roaming'), form('go', 'gimmighoul-roaming')], [false, false, false, true]);
  is('cada Deoxys en su edición', ['attack', 'defense', 'speed'].map(k => ['firered', 'leafgreen', 'emerald'].filter(g => form(g, `deoxys-${k}`))), [['firered'], ['leafgreen'], ['emerald']]);
  is('ninguna etiqueta repite el nombre', d.dex.filter(s => s[0] === s[5]), []);
  is('Pokopia solo tiene los tres especiales', [d.games.find(g => g[0] === 'pokopia')[7], d.games.find(g => g[0] === 'pokopia')[8]], [d.specials.map(s => s.key).sort(), []]);
  is('cantidades', [d.dex.length, d.forms.length, d.games.length], [1025, 348, 45]);
};
