// Gera public/data/{mobs,items,meta}.json.
// Fontes: wiki salva (dados/midgard-wiki/database) e, por cima, o que o atualizador baixou do site (build/cache).
// Uso: node build/build-data.js
const fs = require('fs');
const path = require('path');
const { ELEMS, splitEntries, parseItem, parseMob, normName } = require('./lib/parse');

// cópia da wiki que vai junto do programa (o instalador põe em build/db); senão, a pasta do workspace
const DB = [path.join(__dirname, 'db'), path.resolve(__dirname, '../../../dados/midgard-wiki/database')]
  .find(d => fs.existsSync(path.join(d, 'monstros.txt'))) || path.join(__dirname, 'db');
const CACHE = path.join(__dirname, 'cache');
const DATA = path.resolve(__dirname, '../public/data');
const ITEM_IDS = path.join(__dirname, 'item-ids.json');
const read = p => fs.readFileSync(p, 'utf8');
const cacheFiles = dir => { const d = path.join(CACHE, dir); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.txt')).map(f => read(path.join(d, f))) : []; };

function build({ fromSite = false } = {}) {
  // ---------- itens ----------
  const items = new Map(); // id -> item
  for (const f of ['armas.txt', 'armaduras.txt', 'cartas.txt', 'consumiveis.txt', 'consumiveis2.txt', 'curativos.txt', 'cash.txt']) {
    const p = path.join(DB, f);
    if (!fs.existsSync(p)) continue;
    for (const e of splitEntries(read(p))) { const it = parseItem(e); if (it && !items.has(it.id)) items.set(it.id, it); }
  }
  const siteItems = new Set();
  for (const t of cacheFiles('items')) { const it = parseItem(t); if (it) { items.set(it.id, it); siteItems.add(it.id); } }
  const nameToId = fs.existsSync(ITEM_IDS) ? JSON.parse(read(ITEM_IDS)) : {};
  const byName = new Map();
  for (const it of items.values()) if (!byName.has(it.name) || siteItems.has(it.id)) byName.set(it.name, it);
  const findItem = name => {
    const id = nameToId[name];
    if (id && items.has(id)) return items.get(id);
    return byName.get(name) || byName.get(name.replace(/ \[\d\]$/, '')) || (id ? { id } : null);
  };

  // ---------- monstros ----------
  const mobsById = new Map(), everyMob = new Map();
  if (fs.existsSync(path.join(DB, 'monstros.txt'))) for (const e of splitEntries(read(path.join(DB, 'monstros.txt')))) {
    const m = parseMob(e);
    if (!m || !m.name) continue;
    if (!everyMob.has(m.id)) everyMob.set(m.id, m);
    if (m.kind && m.maps.length && !mobsById.has(m.id)) mobsById.set(m.id, m);
  }
  const siteMobs = cacheFiles('mobs');
  for (const t of siteMobs) { const m = parseMob(t); if (!m || !m.name) continue; everyMob.set(m.id, m); if (m.kind && m.maps.length) mobsById.set(m.id, m); }

  const used = new Set();
  const wrap = d => {
    const it = findItem(d.name);
    if (it && it.id) used.add(it.id);
    return {
      name: d.name, type: d.type || (it && it.kind) || '', chance: d.chance, id: it ? it.id : null,
      loc: it && it.loc ? it.loc : '', script: it && it.script ? it.script.join(' ') : '', classes: it && it.classes ? it.classes.join(', ') : '',
    };
  };
  const mobs = [...mobsById.values()].map(m => {
    const drops = m.drops.map(wrap), prizes = m.prizes.map(wrap);
    return { ...m, drops, prizes, card: drops.find(d => d.type === 'Carta') || null };
  });
  // chefe que se transforma (Belzebu: a 1ª forma nasce no mapa sem drop, a 2ª forma é o MVP que dropa):
  // o card do mapa mostra os drops e o prêmio da forma final
  for (const m of mobs) {
    if (m.drops.length || m.prizes.length) continue;
    const last = [...everyMob.values()].find(x => x.id !== m.id && x.name === m.name && x.kind === 'mvp' && x.drops.length);
    if (!last) continue;
    m.drops = last.drops.map(wrap); m.prizes = last.prizes.map(wrap);
    m.card = m.drops.find(d => d.type === 'Carta') || null;
    Object.assign(m, { kind: 'mvp', exp: last.exp, jexp: last.jexp, finalForm: last.id });
  }
  // drops entregues por script (Âmago etc.), que o site não lista: build/extra-drops.json
  const EXTRA = path.join(__dirname, 'extra-drops.json');
  if (fs.existsSync(EXTRA)) for (const x of JSON.parse(read(EXTRA)).items || []) {
    for (const m of mobs) if (x.mobs.includes(m.id)) (m.extra = m.extra || []).push({ id: x.id, name: x.name, type: x.type || '', note: x.note || '' });
  }
  const seen = new Set();
  const out = mobs.filter(m => { const k = m.name + '|' + m.maps.map(x => x.map).join(','); if (seen.has(k)) return false; seen.add(k); return true; });
  out.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, 'pt') : a.kind === 'mvp' ? -1 : 1));

  // ---------- itens usados (detalhe do popup) ----------
  const itemsOut = {};
  for (const [id, it] of items) if (it && it.name) itemsOut[id] = it;
  // itens da loja da Batalha Campal (Erundek): build/bg-shop.json
  const BG = path.join(__dirname, 'bg-shop.json');
  if (fs.existsSync(BG)) for (const s of JSON.parse(read(BG)).items || []) {
    const it = itemsOut[s.id];
    if (it) itemsOut[s.id] = { ...it, shop: { npc: s.npc, where: s.where, price: s.price, emblem: s.emblem, group: s.group } };
  }
  // todos os monstros (busca geral): os chefes já estão em mobs.json
  const bossIds = new Set(out.map(m => m.id));
  // monstro invocado (Mosca Infernal do Belzebu, os de instância e evento) não tem mapa nem drop,
  // mas entra na busca pelo elemento; as cópias de invocação com o mesmo nome de um que já entrou ficam de fora
  const solid = [...everyMob.values()].filter(m => !bossIds.has(m.id) && (m.maps.length || m.drops.length));
  const named = new Set([...out, ...solid].map(m => m.name));
  const summoned = [...everyMob.values()].filter(m => !bossIds.has(m.id) && !m.maps.length && !m.drops.length && !named.has(m.name) && named.add(m.name));
  const others = [...solid, ...summoned].map(m => {
    const drops = m.drops.map(wrap), prizes = m.prizes.map(wrap);
    return { ...m, drops, prizes, card: drops.find(d => d.type === 'Carta') || null };
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt'));

  // ---------- o que mudou ----------
  fs.mkdirSync(DATA, { recursive: true });
  const prevP = path.join(DATA, 'mobs.json'), metaP = path.join(DATA, 'meta.json');
  const prev = fs.existsSync(prevP) ? JSON.parse(read(prevP)).mobs : [];
  const allP = path.join(DATA, 'allmobs.json');
  const prevAll = fs.existsSync(allP) ? JSON.parse(read(allP)) : [];
  const changes = [...diff(prev, out), ...diff(prevAll, others)];
  const meta = fs.existsSync(metaP) ? JSON.parse(read(metaP)) : { history: [] };
  const now = new Date().toISOString();
  meta.updated = now;
  meta.source = siteMobs.length ? 'site' : 'wiki';
  meta.counts = { mvp: out.filter(m => m.kind === 'mvp').length, mini: out.filter(m => m.kind === 'mini').length, items: Object.keys(itemsOut).length, mobs: others.length };
  meta.history = [{ at: now, source: fromSite ? 'site' : 'local', changes }, ...(meta.history || [])].slice(0, 15);
  if (!fromSite && meta.prevUpdated) meta.updated = meta.prevUpdated;
  if (fromSite) meta.prevUpdated = now;

  fs.writeFileSync(prevP, JSON.stringify({ generated: now, elements: ELEMS, mobs: out }));
  fs.writeFileSync(path.join(DATA, 'items.json'), JSON.stringify(itemsOut));
  fs.writeFileSync(path.join(DATA, 'allmobs.json'), JSON.stringify(others));
  fs.writeFileSync(metaP, JSON.stringify(meta, null, 1));
  return { meta, changes, missingIds: out.reduce((a, m) => a + m.drops.filter(d => !d.id).length, 0) };
}

const pct = c => String(c).replace('.', ',') + '%';
function diff(prev, next) {
  if (!prev.length) return [];
  const P = new Map(prev.map(m => [m.id, m])), N = new Map(next.map(m => [m.id, m]));
  const out = [];
  for (const m of next) {
    const o = P.get(m.id);
    if (!o) { out.push(`Novo ${m.kind === 'mvp' ? 'MVP' : m.kind === 'mini' ? 'miniboss' : 'monstro'}: ${m.name}${m.maps.length ? ` (${m.maps.map(x => x.map).join(', ')})` : ''}`); continue; }
    for (const k of ['hp', 'exp', 'level', 'atk']) if (o[k] !== m[k] && o[k] != null && m[k] != null) out.push(`${m.name}: ${{ hp: 'HP', exp: 'EXP', level: 'nível', atk: 'ataque' }[k]} ${o[k].toLocaleString('pt-BR')} → ${m[k].toLocaleString('pt-BR')}`);
    if (o.element !== m.element || o.elementLv !== m.elementLv) out.push(`${m.name}: elemento ${o.element} ${o.elementLv} → ${m.element} ${m.elementLv}`);
    for (const [list, olist, lbl] of [[m.drops, o.drops, 'drop'], [m.prizes, o.prizes, 'prêmio']]) {
      const od = new Map(olist.map(d => [d.name, d.chance]));
      for (const d of list) {
        if (!od.has(d.name)) out.push(`${m.name}: novo ${lbl} ${d.name} (${pct(d.chance)})`);
        else if (od.get(d.name) !== d.chance) out.push(`${m.name}: ${d.name} ${pct(od.get(d.name))} → ${pct(d.chance)}`);
      }
      const nn = new Set(list.map(d => d.name));
      for (const d of olist) if (!nn.has(d.name)) out.push(`${m.name}: saiu o ${lbl} ${d.name}`);
    }
    const om = o.maps.map(x => x.map + '×' + x.count).join(','), nm = m.maps.map(x => x.map + '×' + x.count).join(',');
    if (om !== nm) out.push(`${m.name}: mapas ${om} → ${nm}`);
  }
  for (const o of prev) if (!N.has(o.id)) out.push(`Saiu: ${o.name}`);
  return out.slice(0, 80);
}

module.exports = { build, DB };
if (require.main === module) {
  const r = build();
  console.log('MVPs:', r.meta.counts.mvp, '| Minibosses:', r.meta.counts.mini, '| itens:', r.meta.counts.items, '| sem id:', r.missingIds, '| mudanças:', r.changes.length);
  r.changes.slice(0, 20).forEach(c => console.log('  ·', c));
}
