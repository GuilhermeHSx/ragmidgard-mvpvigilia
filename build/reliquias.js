// Lê a tabela do Artesão de Relíquias (wiki "Sistemas do servidor" do Midgard) e grava
// public/data/reliquias.json: cada relíquia com posição, efeito, zeny e materiais, e pra cada
// material quem dropa (chance e mapas), cruzando com allmobs.json, items.json e precos.json.
// Uso: node build/reliquias.js     (o atualizar.js também chama)
const fs = require('fs');
const path = require('path');

const SITE = 'https://midgardeternal.com.br';
const URL = SITE + '/wiki/sistemas-do-servidor';
const DATA = path.resolve(__dirname, '../public/data');
const OUT = path.join(DATA, 'reliquias.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VigiliaDeMVP/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ent = s => String(s || '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<!-- -->/g, '')
  .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const norm = s => ent(s).toLowerCase().replace(/\s*\[\d\]\s*$/, '');
const readJson = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

async function page(url) {
  for (let t = 0; t < 4; t++) {
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.text(); } catch (_) {}
    await sleep(1500 * (t + 1));
  }
  throw new Error('Não consegui abrir ' + url);
}

// "12 milhões" · "1,5 milhão" · "800 mil" · "500.000"
function zeny(s) {
  const t = ent(s).toLowerCase();
  const n = parseFloat(t.replace(/\./g, '').replace(',', '.')) || 0;
  return Math.round(/milh/.test(t) ? n * 1e6 : /\bmil\b/.test(t) ? n * 1e3 : n);
}

function parseTable(html) {
  const head = html.search(/>Relíquia<\/th>/);
  if (head < 0) throw new Error('Não achei a tabela do Artesão de Relíquias na wiki. Talvez o layout tenha mudado.');
  const start = html.lastIndexOf('<table', head), end = html.indexOf('</table>', head);
  const rows = [];
  for (const tr of html.slice(start, end).split('<tr').slice(2)) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1]);
    if (tds.length < 5) continue;
    const id = +((tds[0].match(/href="\/database\/item\/(\d+)"/) || [])[1] || 0);
    const mats = ent(tds[3]).split(/,\s*/).map(x => x.match(/^(\d+)\s+(.+)$/)).filter(Boolean).map(m => ({ qty: +m[1], name: m[2].trim() }));
    rows.push({ id, name: ent(tds[0]), pos: ent(tds[1]), effect: ent(tds[2]), mats, zeny: zeny(tds[4]) });
  }
  if (!rows.length) throw new Error('A tabela do Artesão veio vazia.');
  return rows;
}

function crossRef(rows) {
  // allmobs.json não traz todos os chefes (os invocados ficam só em mobs.json): junta os dois
  const mobs = readJson('allmobs.json');
  const seen = new Set(mobs.map(m => m.id));
  try { for (const m of readJson('mobs.json').mobs) if (!seen.has(m.id)) { mobs.push(m); seen.add(m.id); } } catch (_) {}
  const mobByName = new Map(mobs.map(m => [m.name, m]));
  const itemsRaw = readJson('items.json');
  const items = Array.isArray(itemsRaw) ? itemsRaw : (itemsRaw.items || Object.values(itemsRaw));
  const byId = new Map(items.map(it => [it.id, it]));
  const nameToId = new Map();
  for (const it of items) if (!nameToId.has(norm(it.name))) nameToId.set(norm(it.name), it.id);
  try { for (const [id, v] of Object.entries(readJson('precos.json').items)) if (!nameToId.has(norm(v[0]))) nameToId.set(norm(v[0]), +id); } catch (_) {}

  // quem dropa cada item: [mob, chance]
  const drops = new Map();
  for (const m of mobs) for (const d of m.drops || []) {
    const id = d.id || nameToId.get(norm(d.name));
    if (!id) continue;
    if (!drops.has(id)) drops.set(id, []);
    drops.get(id).push({ id: m.id, name: m.name, lv: m.level, kind: m.kind || '', el: m.element, elv: m.elementLv, chance: d.chance,
      maps: (m.maps || []).slice().sort((a, b) => b.count - a.count).slice(0, 3).map(x => [x.map, x.count]) });
  }
  // sem nenhum drop nos monstros: usa o "Dropado por" da página do item, se tiver
  const fallback = id => ((byId.get(id) || {}).droppedBy || []).map(d => {
    const m = mobByName.get(d.name) || {};
    return { id: m.id || 0, name: d.name, lv: d.lv, kind: m.kind || (d.tag === 'MVP' ? 'mvp' : d.tag ? 'mini' : ''), el: m.element || '', elv: m.elementLv || 0,
      chance: d.chance, maps: (m.maps || []).slice().sort((a, b) => b.count - a.count).slice(0, 3).map(x => [x.map, x.count]) };
  });
  // o que rende mais por mapa: chance × quantos nascem no melhor mapa
  const score = f => f.chance * Math.max(1, ...f.maps.map(x => x[1]));
  const missing = [];
  const list = rows.filter(r => r.mats.length).map(r => {
    const it = byId.get(r.id) || {};
    return {
      ...r,
      fullName: it.name || r.name,
      loc: it.loc || '', slots: it.slots || 0, minLv: it.minLv || 0, classes: it.classes || [], script: it.script || [],
      mats: r.mats.map(x => {
        const id = nameToId.get(norm(x.name)) || 0;
        if (!id) missing.push(x.name);
        // quem tem mapa primeiro, depois maior chance
        const got = drops.get(id) || [];
        const from = (got.length ? got : fallback(id)).sort((a, b) => (b.maps.length > 0) - (a.maps.length > 0) || score(b) - score(a)).slice(0, 4);
        const note = /^Tintura /.test(x.name) && !from.length
          ? 'Não cai de monstro no Midgard. No oficial, tintura é feita pelo NPC de tinturas de Morroc; também dá pra comprar de jogador.'
          : !from.length ? 'Nenhum monstro dropa no Midgard: quest, troca ou compra de jogador.' : '';
        return { ...x, id, from, note };
      }),
    };
  });
  return { list, missing };
}

async function updateReliquias() {
  const rows = parseTable(await page(URL));
  const { list, missing } = crossRef(rows);
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: URL, list }));
  return { count: list.length, missing };
}

module.exports = { updateReliquias };
if (require.main === module) updateReliquias().then(r => console.log('ok', r.count, 'relíquias', r.missing.length ? '· sem ID: ' + r.missing.join(', ') : '')).catch(e => { console.error(e.message); process.exit(1); });
