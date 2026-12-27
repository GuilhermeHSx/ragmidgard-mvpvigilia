// Baixa só as imagens que faltam: sprite dos monstros, ícone dos itens, arte das cartas e figura dos equipamentos.
// Uso: node build/fetch-assets.js   (lê public/data/mobs.json e items.json)
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const IMG = path.join(ROOT, 'public/img');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      if (r.status === 404) return null;
    } catch (_) { /* tenta de novo */ }
    await sleep(800);
  }
  return null;
}

async function fetchAssets(progress = () => {}) {
  const { mobs } = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/mobs.json'), 'utf8'));
  const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/items.json'), 'utf8'));
  const jobs = [];
  const want = (dir, name, url) => { const f = path.join(IMG, dir, name); if (!fs.existsSync(f)) jobs.push({ f, url }); };
  for (const d of ['mobs', 'items', 'cards', 'collection']) fs.mkdirSync(path.join(IMG, d), { recursive: true });

  const ids = new Set();
  for (const m of mobs) {
    want('mobs', m.id + '.gif', `https://ratemyserver.net/mobs/${m.id}.gif`);
    for (const d of [...m.drops, ...m.prizes]) if (d.id) ids.add(d.id);
  }
  for (const id of ids) {
    want('items', id + '.png', `https://static.divine-pride.net/images/items/item/${id}.png`);
    const it = items[id] || {};
    const type = it.kind || ([...mobs.flatMap(m => [...m.drops, ...m.prizes])].find(d => d.id === id) || {}).type;
    if (type === 'Carta') want('cards', id + '.png', `https://static.divine-pride.net/images/items/cards/${id}.png`);
    if (type === 'Arma' || type === 'Armadura') want('collection', id + '.png', `https://static.divine-pride.net/images/items/collection/${id}.png`);
  }

  let ok = 0, miss = 0;
  for (let i = 0; i < jobs.length; i++) {
    const { f, url } = jobs[i];
    const b = await get(url);
    if (b && b.length > 100) { fs.writeFileSync(f, b); ok++; } else miss++;
    progress(i + 1, jobs.length);
    await sleep(60);
  }
  return { ok, miss, total: jobs.length };
}

module.exports = { fetchAssets };
if (require.main === module) {
  fetchAssets((i, n) => { if (i % 20 === 0 || i === n) process.stdout.write(`\r${i}/${n}`); })
    .then(r => console.log(`\nimagens baixadas: ${r.ok} · sem imagem no servidor: ${r.miss}`));
}
