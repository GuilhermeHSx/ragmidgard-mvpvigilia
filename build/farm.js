// Cruza os monstros comuns (allmobs.json) com a tabela de preços (precos.json) e grava
// public/data/farm.json: quem nasce em cada mapa, quanto, o que dropa e quanto vale no NPC.
// A conta de zeny por kill/hora é feita na tela (depende dos bônus e do seu char).
// Uso: node build/farm.js
const fs = require('fs');
const path = require('path');

const DATA = path.resolve(__dirname, '../public/data');
const ELEMS = ['Neutro', 'Água', 'Terra', 'Fogo', 'Vento', 'Veneno', 'Sagrado', 'Sombrio', 'Fantasma', 'Morto-Vivo'];
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();

function buildFarm() {
  const mobs = JSON.parse(fs.readFileSync(path.join(DATA, 'allmobs.json'), 'utf8'));
  const P = JSON.parse(fs.readFileSync(path.join(DATA, 'precos.json'), 'utf8')).items;
  const byName = {};
  for (const [id, v] of Object.entries(P)) { const k = norm(v[0]); if (!byName[k]) byName[k] = +id; }

  const items = {}, outMobs = {}, maps = {};
  let missing = 0;
  for (const m of mobs) {
    if (m.kind || !m.maps || !m.maps.length) continue; // MVP e miniboss ficam na Vigília
    const drops = [];
    for (const d of m.drops) {
      const id = d.id && P[d.id] ? d.id : byName[norm(d.name)];
      if (!id) { missing++; continue; }
      const p = P[id];
      items[id] = [p[0].replace(/\s*\[(\d)\]/, ' [$1]'), p[1], p[2], Math.floor(p[3] / 2)]; // NPC paga metade do preço de compra
      drops.push([id, d.chance]);
    }
    outMobs[m.id] = [m.name, m.level, m.hp, m.element, m.elementLv, m.race, m.size, ELEMS.map(e => m.elemDmg[e] ?? 100), drops];
    for (const x of m.maps) (maps[x.map] = maps[x.map] || []).push([m.id, x.count]);
  }
  const out = { updated: new Date().toISOString(), items, mobs: outMobs, maps };
  fs.writeFileSync(path.join(DATA, 'farm.json'), JSON.stringify(out));
  return { maps: Object.keys(maps).length, mobs: Object.keys(outMobs).length, items: Object.keys(items).length, missing };
}

module.exports = { buildFarm };
if (require.main === module) console.log(buildFarm());
