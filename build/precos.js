// Baixa a tabela de itens da database do Midgard (id, nome, tipo, peso, preço de compra)
// e grava public/data/precos.json. É dela que sai o preço de venda pro NPC usado na aba Farm.
// Uso: node build/precos.js     (o atualizar.js também chama)
const fs = require('fs');
const path = require('path');

const SITE = 'https://midgardeternal.com.br';
const OUT = path.resolve(__dirname, '../public/data/precos.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VigiliaDeMVP/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ent = s => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<!-- -->/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const num = s => +(String(s || '').replace(/[^\d]/g, '')) || 0;

async function page(url) {
  for (let t = 0; t < 4; t++) {
    try { const r = await fetch(url, { headers: UA }); if (r.ok) return await r.text(); } catch (_) {}
    await sleep(1500 * (t + 1));
  }
  throw new Error('Não consegui abrir ' + url);
}

function parse(h) {
  const rows = [];
  for (const tr of h.split('<tr').slice(1)) {
    const id = (tr.match(/href="\/database\/item\/(\d+)"/) || [])[1];
    if (!id) continue;
    const name = ent((tr.match(/<span class="truncate">([\s\S]*?)<\/span>(?=<span class="inline-flex)/) || tr.match(/<span class="truncate">([\s\S]*?)<\/a>/) || [])[1] || '');
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => ent(x[1]));
    const badge = ent((tr.match(/<span class="inline-flex items-center rounded[^"]*"[^>]*>([^<]*)<\/span>/) || [])[1] || '');
    const slots = (tr.match(/\[(?:<!-- -->)?(\d)(?:<!-- -->)?\]/) || [])[1];
    rows.push([+id, slots && slots !== '0' && !/\[\d\]/.test(name) ? `${name} [${slots}]` : name, badge, parseFloat(tds[2]) || 0, num(tds[3])]);
  }
  return rows;
}

async function updatePrecos(progress = () => {}) {
  const first = await page(`${SITE}/database?page=1`);
  const total = +((first.match(/Página\s*(?:<!-- -->)?\s*1\s*(?:<!-- -->)?\s*de\s*(?:<!-- -->)?\s*(\d+)/) || [])[1] || 0) || 250;
  const items = {};
  const add = rows => rows.forEach(([id, name, type, w, buy]) => { items[id] = [name, type, w, buy]; });
  add(parse(first));
  let done = 1, next = 2;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next <= total) {
      const p = next++;
      const rows = parse(await page(`${SITE}/database?page=${p}`));
      add(rows);
      progress(++done, total);
      await sleep(150);
      if (!rows.length) next = total + 1; // passou do fim
    }
  }));
  const n = Object.keys(items).length;
  if (n < 1000) throw new Error('A tabela de itens veio incompleta (' + n + ' itens).');
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: SITE + '/database', items }));
  return { count: n };
}

module.exports = { updatePrecos };
if (require.main === module) updatePrecos((i, t) => { if (i % 20 === 0) console.log(i + '/' + t); }).then(r => console.log('ok', r.count)).catch(e => { console.error(e.message); process.exit(1); });
