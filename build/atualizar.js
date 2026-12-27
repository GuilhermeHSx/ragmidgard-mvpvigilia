// Atualiza os dados do programa direto do site do Midgard Eternal.
// 1) lista os MVPs do site (filtro "Somente MVP"), os minibosses que já conhecemos e todos os outros monstros
// 2) baixa a página de cada monstro; dos itens, baixa os drops dos chefes e os que ainda não conhecemos
// 3) regera public/data/*.json e baixa as imagens que faltarem
// Uso: node build/atualizar.js        (o botão "Atualizar agora" em Ajustes roda este mesmo arquivo)
// Linhas "@@ etapa|feito|total|texto" são o progresso que o servidor repassa pra tela.
const fs = require('fs');
const path = require('path');
const html2text = require('./lib/html2text');
const { parseMob } = require('./lib/parse');
const { build, DB } = require('./build-data');
const { splitEntries, parseItem } = require('./lib/parse');
const { fetchAssets } = require('./fetch-assets');
const { updatePets } = require('./pets');
const { updatePrecos } = require('./precos');
const { buildFarm } = require('./farm');
const { updateReliquias } = require('./reliquias');
const { updateNovidades } = require('./novidades');

const SITE = 'https://midgardeternal.com.br';
const CACHE = path.join(__dirname, 'cache');
const ITEM_IDS = path.join(__dirname, 'item-ids.json');
const RODIZIO = path.join(__dirname, 'rodizio.json');
const PRECOS_JSON = path.resolve(__dirname, '../public/data/precos.json');
const MOBS_JSON = path.resolve(__dirname, '../public/data/mobs.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VigiliaDeMVP/1.0' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const say = (step, done, total, msg) => console.log(`@@ ${step}|${done}|${total}|${msg}`);

const tenta = fn => { try { return fn(); } catch (_) { return null; } }; // página ilegível vira null

async function page(url) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch (_) { /* rede instável: tenta de novo */ }
    await sleep(1000 * (t + 1));
  }
  throw new Error('Não consegui abrir ' + url + '. Confira a internet ou se o site do Midgard está no ar.');
}

// roda fn em cada item com no máximo `n` ao mesmo tempo
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await fn(list[k], k); await sleep(120); } }));
}

(async () => {
  const tmp = path.join(__dirname, 'cache.new');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(path.join(tmp, 'mobs'), { recursive: true });
  fs.mkdirSync(path.join(tmp, 'items'), { recursive: true });

  // 1) lista de MVPs
  say('lista', 0, 1, 'Lendo a lista de MVPs do site');
  const ids = new Set();
  for (let p = 1; p <= 20; p++) {
    const h = await page(`${SITE}/database/mobs?boss=1&page=${p}`);
    const found = [...h.matchAll(/href="\/database\/mob\/(\d+)"/g)].map(x => +x[1]);
    const before = ids.size;
    found.forEach(id => ids.add(id));
    if (ids.size === before || !/Próxima/.test(html2text(h))) break;
  }
  if (!ids.size) throw new Error('O site não devolveu nenhum MVP. Talvez o layout tenha mudado.');
  const known = fs.existsSync(MOBS_JSON) ? JSON.parse(fs.readFileSync(MOBS_JSON, 'utf8')).mobs : [];
  known.forEach(m => ids.add(m.id));
  const bossIds = new Set(ids);
  // todos os outros monstros (drops, mapas e cartas dos comuns também mudam nas atualizações do servidor)
  say('lista', 0, 1, 'Lendo a lista de todos os monstros');
  for (let p = 1; p <= 80; p++) {
    const h = await page(`${SITE}/database/mobs?page=${p}`);
    const found = new Set([...h.matchAll(/href="\/database\/mob\/(\d+)"/g)].map(x => +x[1]));
    const before = ids.size;
    found.forEach(id => ids.add(id));
    if (found.size <= 12 || ids.size === before) break; // só sobraram os destaques do topo: acabou a lista
    await sleep(120);
  }
  const mobIds = [...ids];

  // 2) páginas dos monstros
  const nameToId = fs.existsSync(ITEM_IDS) ? JSON.parse(fs.readFileSync(ITEM_IDS, 'utf8')) : {};
  // itens que já temos (cópia da wiki + baixados antes): dos monstros comuns, só baixa item novo
  const knownItems = new Set();
  for (const f of ['armas.txt', 'armaduras.txt', 'cartas.txt', 'consumiveis.txt', 'consumiveis2.txt', 'curativos.txt', 'cash.txt']) {
    const p = path.join(DB, f);
    if (fs.existsSync(p)) for (const e of splitEntries(fs.readFileSync(p, 'utf8'))) { const it = parseItem(e); if (it) knownItems.add(it.id); }
  }
  const oldItems = path.join(CACHE, 'items');
  if (fs.existsSync(oldItems)) for (const f of fs.readdirSync(oldItems)) knownItems.add(+f.replace('.txt', ''));
  const itemIds = new Set();
  let n = 0, lidos = 0, comDrop = 0;
  await pool(mobIds, 3, async id => {
    const h = await page(`${SITE}/database/mob/${id}`);
    n++;
    if (!h) return;
    const txt = html2text(h);
    const entry = `===== #${id}\n${txt}\n`;
    const m = tenta(() => parseMob(entry));
    say('monstros', n, mobIds.length, m && m.name ? m.name : '#' + id);
    if (m && m.name && m.hp) lidos++;
    if (m && m.drops.length) comDrop++;
    if (!m || !m.name || (!m.maps.length && !m.drops.length)) return; // sem mapa nem drop (evento/invocado): não entra
    fs.writeFileSync(path.join(tmp, 'mobs', id + '.txt'), entry);
    const chefe = bossIds.has(id) || m.kind;
    // o slot vem num <span> separado: "Foice<span> [<!-- -->1<!-- -->]</span>"
    for (const x of h.matchAll(/href="\/database\/item\/(\d+)"[^>]*>(?:<img[^>]*\/?>)?\s*<span class="truncate">([^<]*)(?:<span[^>]*>\s*\[(?:<!-- -->)?(\d)(?:<!-- -->)?\]<\/span>)?/g)) {
      const base = x[2].replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      const name = x[3] ? `${base} [${x[3]}]` : base;
      nameToId[name] = +x[1];
      if (chefe || !knownItems.has(+x[1])) itemIds.add(+x[1]);
    }
  });

  // trava de segurança: se o site mudou de layout, para aqui e mantém os dados que já temos
  if (lidos < mobIds.length * 0.7 || comDrop < mobIds.length * 0.4)
    throw new Error('O site do Midgard mudou de layout e não deu pra ler os monstros. Os dados que você já tinha continuam valendo.');

  // itens que não caem de monstro também mudam: baixa os novos da listagem e revisa um lote dos antigos a cada vez
  say('precos', 0, 1, 'Lendo a lista de itens e preços');
  let precosErro = '';
  try { await updatePrecos((i, t) => say('precos', i, t, 'Lista de itens e preços')); } catch (e) { precosErro = e.message; }
  const listados = fs.existsSync(PRECOS_JSON) ? Object.keys(JSON.parse(fs.readFileSync(PRECOS_JSON, 'utf8')).items).map(Number).sort((a, b) => a - b) : [];
  listados.filter(id => !knownItems.has(id)).sort(() => Math.random() - 0.5).slice(0, 300).forEach(id => itemIds.add(id));
  const LOTE = 300;
  let pos = 0;
  try { pos = +JSON.parse(fs.readFileSync(RODIZIO, 'utf8')).pos || 0; } catch (_) { /* primeira vez */ }
  if (pos >= listados.length) pos = 0;
  listados.slice(pos, pos + LOTE).forEach(id => itemIds.add(id));

  // 3) páginas dos itens
  const list = [...itemIds];
  n = 0;
  await pool(list, 3, async id => {
    const h = await page(`${SITE}/database/item/${id}`);
    n++;
    if (!h) return;
    const txt = html2text(h).replace(/^←.*\n/, '');
    say('itens', n, list.length, txt.split('\n')[0]);
    const entry = `===== #${id}\n${txt}\n`;
    const it = tenta(() => parseItem(entry));
    if (it && it.name) fs.writeFileSync(path.join(tmp, 'items', id + '.txt'), entry); // página ilegível: fica o que já tínhamos
  });

  // itens baixados em atualizações anteriores e que não vieram agora continuam valendo
  if (fs.existsSync(oldItems)) for (const f of fs.readdirSync(oldItems)) {
    const dst = path.join(tmp, 'items', f);
    if (!fs.existsSync(dst)) fs.copyFileSync(path.join(oldItems, f), dst);
  }
  // troca o cache antigo pelo novo só no fim (se algo falhar no meio, o antigo continua valendo)
  fs.rmSync(CACHE, { recursive: true, force: true });
  fs.renameSync(tmp, CACHE);
  fs.writeFileSync(ITEM_IDS, JSON.stringify(nameToId, null, 1));
  fs.writeFileSync(RODIZIO, JSON.stringify({ pos: pos + LOTE }));

  say('montando', 0, 1, 'Montando os dados');
  const r = build({ fromSite: true });
  say('pets', 0, 1, 'Lendo a wiki de pets');
  let pets = null;
  try { pets = await updatePets((i, t) => say('pets', i, t, 'Sprites dos pets')); } catch (e) { pets = { error: e.message }; }
  let farm = null;
  try { farm = buildFarm(); if (precosErro) farm = { error: precosErro }; } catch (e) { farm = { error: e.message }; }
  say('reliquias', 0, 1, 'Lendo as receitas do Artesão de Relíquias');
  let rel = null;
  try { rel = await updateReliquias(); } catch (e) { rel = { error: e.message }; }
  let nov = null;
  try { nov = await updateNovidades(); } catch (e) { nov = { error: e.message }; }
  say('imagens', 0, 1, 'Baixando imagens novas');
  const a = await fetchAssets((i, t) => say('imagens', i, t, 'Imagens novas'));
  say('fim', 1, 1, `${r.meta.counts.mvp} MVPs · ${r.meta.counts.mini} minibosses · ${r.changes.length} mudança(s) · ${a.ok} imagem(ns) nova(s)${pets && !pets.error ? ` · ${pets.count} pets${pets.changed.length ? ` (${pets.changed.length} mudaram)` : ''}` : ' · pets: falhou'}${farm && !farm.error ? ` · farm: ${farm.maps} mapas` : ' · farm: falhou'}${rel && !rel.error ? ` · ${rel.count} relíquias` : ' · relíquias: falhou'}${nov && !nov.error ? '' : ' · novidades: falhou'}`);
})().catch(e => { console.log('@@ erro|0|0|' + e.message); process.exit(1); });
