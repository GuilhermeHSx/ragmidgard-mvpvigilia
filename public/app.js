/* Vigília de MVP — lógica */
(() => {
'use strict';

// ---------------- constantes ----------------
const ELEMS = ['Neutro', 'Água', 'Terra', 'Fogo', 'Vento', 'Veneno', 'Sagrado', 'Sombrio', 'Fantasma', 'Morto-Vivo'];
const ECOLOR = { 'Neutro': '--e-neutro', 'Água': '--e-agua', 'Terra': '--e-terra', 'Fogo': '--e-fogo', 'Vento': '--e-vento',
  'Veneno': '--e-veneno', 'Sagrado': '--e-sagrado', 'Sombrio': '--e-sombrio', 'Fantasma': '--e-fantasma', 'Morto-Vivo': '--e-mortovivo' };
const RACE = { Demihuman: 'Humanoide' };
const MR_RATE = [40, 20, 10, 5, 1];
const LOC = { Head_Top: 'chapéu (topo)', Head_Mid: 'chapéu (meio)', Head_Low: 'chapéu (baixo)', Armor: 'armadura', Garment: 'capa',
  Shoes: 'sapato', Both_Accessory: 'acessório', Right_Hand: 'arma', Left_Hand: 'escudo', Both_Hand: 'arma (2 mãos)' };
const DEFAULT_TOOLS = {
  'Neutro': 'Espada Veterana +4 (Abismo) / Krasnaya',
  'Fogo': 'Conversor de Fogo', 'Água': 'Conversor de Água', 'Vento': 'Conversor de Vento', 'Terra': 'Conversor de Terra',
  'Sagrado': 'Aspersio (Sacerdote)', 'Fantasma': 'Comedor Sangrento', 'Veneno': '', 'Sombrio': '', 'Morto-Vivo': '',
};

// ---------------- estado ----------------
let DATA = null, BY_ID = new Map(), ITEMS = {}, META = null, ALL_BY_ID = new Map(), allReady = null;
let S = {
  kills: [], cleared: {}, favs: [], resp: {}, notified: {},
  settings: { lead: 5, sound: true, gum: 0, mr4: false, dropExtra: 0, mrLevel: 1, manual: 0, rotdRace: '', rotdPct: 0, tools: { ...DEFAULT_TOOLS } },
};
const ui = { kind: 'all', q: '', weak: '', sort: 'name', killFor: null, killAgo: 0, openId: null, editResp: null, more: {}, view: 'vigil',
  db: { cat: 'w-2hsword', cls: '', slot: false, sort: 'power', el: '' } };

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = n => n.toLocaleString('pt-BR');
const pad = n => String(n).padStart(2, '0');
const hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dayLabel = t => {
  const d = new Date(t), now = new Date();
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((b - a) / 864e5);
  return diff === 0 ? 'hoje' : diff === 1 ? 'ontem' : d.toLocaleDateString('pt-BR');
};
const dur = ms => {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}h ${pad(m)}m` : `${pad(m)}:${pad(x)}`;
};
const durLong = ms => { const m = Math.round(ms / 60000); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); return h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ecss = e => `var(${ECOLOR[e] || '--e-neutro'})`;
const elChip = (e, lv) => `<span class="el" style="--c:${ecss(e)}">${esc(e)}${lv ? ' ' + lv : ''}</span>`;
const race = r => RACE[r] || r;

// ---------------- persistência ----------------
let saveT = null;
function save() {
  localStorage.setItem('vigilia', JSON.stringify(S));
  clearTimeout(saveT);
  saveT = setTimeout(() => fetch('/api/state', { method: 'PUT', body: JSON.stringify(S) }).catch(() => {}), 400);
}
async function load() {
  let st = null;
  try { const r = await fetch('/api/state', { cache: 'no-store' }); st = await r.json(); } catch (_) {}
  if (!st || !st.kills) { try { st = JSON.parse(localStorage.getItem('vigilia') || 'null'); } catch (_) {} }
  if (st && st.kills) {
    S = { ...S, ...st, settings: { ...S.settings, ...(st.settings || {}), tools: { ...DEFAULT_TOOLS, ...((st.settings || {}).tools || {}) } } };
  }
}

// ---------------- renascimento ----------------
function respawnFor(m, map) {
  const own = S.resp[m.id + '|' + map];
  if (own) return { ...own, src: 'seu' };
  const R = window.RESPAWN;
  return R[m.id + '|' + map] || R[String(m.id)] || (m.kind === 'mvp' ? window.RESPAWN_MVP_DEFAULT : window.RESPAWN_MINI_DEFAULT);
}
let MAPN = {};
let PETS = [];
// Nome do mapa em português (tabela do cliente do Midgard); campos sem entrada usam o padrão dos vizinhos.
function mapInfo(code) {
  const e = MAPN[code]; if (e) return e;
  const a = String(code).match(/^(.+?)(\d+)$/), t = a && MAPN.__tpl && MAPN.__tpl[a[1]];
  return t ? { name: t + ' (' + (+a[2]) + ')' } : null;
}
const mapName = code => (mapInfo(code) || {}).name || code;
// Região ("Arredores de Rachel (3)") quando o nome do mapa não diz onde fica
const mapRegion = code => { const e = mapInfo(code); return e && e.sub && /\(\d+\)$/.test(e.sub) && !e.name.includes('(') ? e.sub : ''; };
function latestKill(id, map) {
  let k = null;
  for (const x of S.kills) if (x.mobId === id && x.map === map && (!k || x.at > k.at)) k = x;
  return k;
}
function timers() {
  const out = [], now = Date.now();
  for (const m of DATA.mobs) for (const { map } of m.maps) {
    const k = latestKill(m.id, map);
    if (!k) continue;
    const key = m.id + '|' + map;
    if (S.cleared[key] && S.cleared[key] >= k.at) continue;
    const r = respawnFor(m, map);
    const announced = !!k.spawnAt; // o jogo avisou "o chefe aparece em um minuto": hora exata
    const start = announced ? k.spawnAt : k.at + r.min * 6e4, end = announced ? k.spawnAt : k.at + r.max * 6e4;
    const lead = (S.settings.lead || 0) * 6e4;
    const state = now < start - lead ? 'dead' : now < start ? 'soon' : now < end ? 'window' : 'alive';
    out.push({ m, map, k, key, r, start, end, state, announced });
  }
  return out;
}
function timerOf(id) {
  const t = timers().filter(x => x.m.id === id);
  if (!t.length) return null;
  return t.sort((a, b) => a.start - b.start)[0];
}

// ---------------- bônus ----------------
function dropMult() {
  const st = S.settings;
  return 1 + (+st.gum || 0) / 100 + (st.mr4 ? .5 : 0) + (+st.dropExtra || 0) / 100;
}
const adjChance = c => Math.min(100, c * dropMult());
function expFor(m) {
  const st = S.settings;
  let mult = MR_RATE[+st.mrLevel || 0] / 40 * (1 + (+st.manual || 0) / 100);
  if (st.rotdRace && race(m.race) === st.rotdRace) mult *= 1 + (+st.rotdPct || 0) / 100;
  return { base: Math.round(m.exp * mult), job: Math.round(m.jexp * mult), mult };
}
function killsFor(p) { // p em %
  if (p <= 0) return Infinity;
  return Math.round(100 / p);
}
function chanceIn(p, n) { return (1 - Math.pow(1 - p / 100, n)) * 100; }

// ---------------- arsenal / melhor elemento ----------------
function bestFor(m) {
  const tools = S.settings.tools;
  let best = null;
  for (const e of ELEMS) {
    if (!tools[e]) continue;
    const v = m.elemDmg[e] ?? 100;
    if (!best || v > best.v) best = { e, v, tool: tools[e] };
  }
  return best;
}
function topWeak(m) {
  return ELEMS.map(e => ({ e, v: m.elemDmg[e] ?? 100 })).sort((a, b) => b.v - a.v)[0];
}

// ---------------- itens ----------------
const describe = script => (window.FX ? FX.short(script) : '');
const CLASS_PT = { All: 'Todas', Novice: 'Aprendiz', SuperNovice: 'Super Aprendiz', Swordman: 'Espadachim', Knight: 'Cavaleiro', Crusader: 'Templário',
  Mage: 'Mago', Wizard: 'Bruxo', Sage: 'Sábio', Archer: 'Arqueiro', Hunter: 'Caçador', Bard: 'Bardo', Dancer: 'Odalisca', Acolyte: 'Noviço', Priest: 'Sacerdote',
  Monk: 'Monge', Merchant: 'Mercador', Blacksmith: 'Ferreiro', Alchemist: 'Alquimista', Thief: 'Gatuno', Assassin: 'Mercenário', Rogue: 'Arruaceiro',
  Taekwon: 'Taekwon', StarGladiator: 'Mestre Taekwon', SoulLinker: 'Espiritualista', Gunslinger: 'Justiceiro', Ninja: 'Ninja' };
const SUB_PT = { '1hSword': 'Espada de 1 mão', '2hSword': 'Espada de 2 mãos', Dagger: 'Adaga', '1hSpear': 'Lança de 1 mão', '2hSpear': 'Lança de 2 mãos',
  '1hAxe': 'Machado de 1 mão', '2hAxe': 'Machado de 2 mãos', Mace: 'Maça', Staff: 'Cajado', '2hStaff': 'Cajado de 2 mãos', Bow: 'Arco', Knuckle: 'Soqueira',
  Musical: 'Instrumento', Whip: 'Chicote', Book: 'Livro', Katar: 'Katar', Revolver: 'Revólver', Rifle: 'Rifle', Gatling: 'Metralhadora',
  Shotgun: 'Espingarda', Grenade: 'Lança-granadas', Huuma: 'Shuriken Huuma' };
const CARD_LOC = { Right_Hand: 'arma', Left_Hand: 'escudo', Armor: 'armadura', Garment: 'capa', Shoes: 'sapato', Both_Accessory: 'acessório',
  Head_Top: 'chapéu', Head_Mid: 'chapéu', Head_Low: 'chapéu' };
const locText = (loc, kind) => {
  const parts = String(loc || '').split(/[,·]/).map(x => x.trim()).filter(Boolean);
  const map = kind === 'Carta' ? CARD_LOC : LOC;
  return [...new Set(parts.map(x => map[x] || ''))].filter(Boolean).join(' / ');
};

// ---------------- render: lápides ----------------
function renderTombs() {
  const ts = timers().sort((a, b) => {
    const o = { alive: 0, window: 1, soon: 2, dead: 3 };
    return o[a.state] - o[b.state] || a.start - b.start;
  });
  const now = Date.now();
  const counts = { alive: 0, window: 0, soon: 0, dead: 0 };
  ts.forEach(t => counts[t.state]++);
  $('#vigilSummary').textContent = ts.length
    ? `${counts.alive} vivo${counts.alive === 1 ? '' : 's'} · ${counts.window} em janela · ${counts.soon + counts.dead} no túmulo`
    : '';
  if (!ts.length) {
    $('#tombs').innerHTML = `<div class="empty"><strong>Nenhum túmulo marcado</strong>
      <p>Quando matar um MVP, ou achar o túmulo de um, abra ele no bestiário e clique em <b>Registrar morte</b>.</p></div>`;
    return;
  }
  $('#tombs').innerHTML = ts.map((t, i) => {
    const { m, map, k, state } = t;
    let count, label, pct;
    if (state === 'alive') { count = 'Vivo'; label = now - t.end < 6e4 ? 'acabou de nascer' : 'nasceu há ' + durLong(now - t.end); pct = 100; }
    else if (state === 'window') { count = 'Pode estar vivo'; label = `nasce entre ${hhmm(t.start)} e ${hhmm(t.end)}`; pct = Math.min(100, (now - t.start) / Math.max(1, t.end - t.start) * 100); }
    else { count = dur(t.start - now); label = t.announced ? 'anunciado · nasce em' : state === 'soon' ? 'nasce em breve' : 'nasce em'; pct = Math.min(100, (now - k.at) / (t.start - k.at) * 100); }
    const by = k.by === 'outro' ? `<b class="other">${esc(k.player || 'outro jogador')}</b>` : '<b>você</b>';
    return `<article class="tomb ${state}" style="animation-delay:${Math.min(i, 12) * 40}ms" data-open="${m.id}" tabindex="0">
      <img class="sprite" src="img/mobs/${m.id}.gif" alt="">
      <div class="rip">R · I · P</div>
      <div class="t-name">${esc(m.name)}</div>
      <div class="t-map"><b title="${esc(mapName(map))}">${esc(mapName(map))}</b><code>${esc(map)}</code></div>
      <div class="t-count">${count}</div>
      <div class="t-state">${label}</div>
      <div class="t-bar"><i style="width:${pct}%"></i></div>
      <div class="t-by">morto por ${by} · <span class="nw">${dayLabel(k.at)} ${hhmm(k.at)}</span></div>
      <div class="t-actions">
        ${state !== 'alive' ? `<button class="announce" data-announce="${k.id}" title="Aviso do servidor (1 min) ou o tempo que o espelho mostra">${t.announced ? 'Ajustar hora exata' : 'Sei quando nasce'}</button>` : ''}
        <button data-kill="${m.id}" data-map="${esc(map)}">Morreu de novo</button>
        <button data-clear="${t.key}">Limpar</button>
      </div>
    </article>`;
  }).join('');
}

// ---------------- render: bestiário ----------------
function filtered() {
  let list = DATA.mobs.filter(m => {
    if (ui.kind === 'mvp' && m.kind !== 'mvp') return false;
    if (ui.kind === 'mini' && m.kind !== 'mini') return false;
    if (ui.kind === 'fav' && !S.favs.includes(m.id)) return false;
    if (ui.weak && (m.elemDmg[ui.weak] ?? 100) <= 100) return false;
    return true;
  });
  const by = ui.sort;
  if (by === 'timer') {
    const tm = new Map(timers().map(t => [t.m.id, t.start]));
    list.sort((a, b) => (tm.get(a.id) ?? Infinity) - (tm.get(b.id) ?? Infinity) || a.name.localeCompare(b.name, 'pt'));
  } else if (by === 'name') list.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'mvp' ? -1 : 1) || a.name.localeCompare(b.name, 'pt'));
  else list.sort((a, b) => b[by] - a[by]);
  return list;
}
function timerMap() {
  const tmap = new Map();
  for (const t of timers()) { const cur = tmap.get(t.m.id); if (!cur || t.start < cur.start) tmap.set(t.m.id, t); }
  return tmap;
}
function renderGrid() {
  if (ui.q.trim()) { showView(); return renderResults(); }
  if (!$('#viewResults').hidden) showView();
  const list = filtered();
  const tmap = timerMap();
  if (!list.length) {
    $('#grid').innerHTML = `<div class="empty"><strong>Nada encontrado</strong><p>Tire o filtro de elemento ou escolha outra aba.</p></div>`;
    return;
  }
  $('#grid').innerHTML = list.map(m => mobCard(m, tmap)).join('');
}
function mobCard(m, tmap, why) {
  {
    const b = bestFor(m), t = tmap.get(m.id);
    const best = b ? `Bata com <b style="color:${ecss(b.e)}">${b.e}</b> · ${b.v}%` : '';
    return `<button class="card" data-open="${m.id}">
      ${t ? `<span class="live ${t.state === 'soon' ? 'dead' : t.state}" title="Tem túmulo marcado"></span>` : ''}
      <span class="kind ${m.kind}">${m.kind === 'mvp' ? 'MVP' : 'MINI'}</span>
      <span class="portrait"><img class="sprite" loading="lazy" src="img/mobs/${m.id}.gif" alt=""></span>
      <span>
        <h3 class="c-name">${esc(m.name)}</h3>
        <span class="c-meta">${elChip(m.element, m.elementLv)} <span class="c-lv">Nv ${m.level} · ${esc(race(m.race))}</span></span>
        <div class="c-best">${best}</div>
        ${why ? `<div class="c-why">${why}</div>` : ''}
      </span>
      ${S.favs.includes(m.id) ? '<span class="fav" aria-label="favorito">★</span>' : ''}
    </button>`;
  }
}

// ---------------- busca geral ----------------
// Procura em monstros, itens, cartas, efeitos (skills), mapas e classes, sem ligar pra acento ou maiúscula.
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let SIDX = null;
const words = s => s.split(/[^a-z0-9]+/).filter(Boolean);
// Distância de edição (quantas letras trocar) pra aceitar erro de digitação: "venberk" acha "Vanberk".
function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}
const near = (t, ws) => t.length >= 4 && ws.some(w => {
  const max = t.length >= 7 ? 2 : 1;
  return Math.abs(w.length - t.length) <= max && lev(t, w) <= max || w.length > t.length && lev(t, w.slice(0, t.length)) <= max;
});
function buildIndex() {
  const items = Object.values(ITEMS).map(it => {
    const fx = FX.lines(it.script).map(l => (l.cond ? l.cond + ': ' : '') + (l.t || l.raw));
    const meta = [it.kind, SUB_PT[it.sub] || it.sub, locText(it.loc, it.kind), /Head_/.test(it.loc) ? 'capacete cabeca elmo chapeu' : '',
      (it.classes || []).map(c => CLASS_PT[c] || c).join(' '), it.shop ? 'bg batalha campal erundek emblema ' + it.shop.emblem + ' ' + it.shop.group : ''].join(' ');
    const name = norm(it.name + ' ' + (it.aegis || '').replace(/_/g, ' '));
    return { it, name, words: words(name), fx, fxn: fx.map(norm), raw: norm(it.script.join(' ')), meta: norm(meta),
      drops: (it.droppedBy || []).map(d => ({ d, n: norm(d.name) })) };
  });
  const mobs = [...DATA.mobs, ...[...ALL_BY_ID.values()].filter(m => !BY_ID.has(m.id))].map(m => ({
    m, name: norm(m.name + ' ' + m.aegis), words: words(norm(m.name + ' ' + m.aegis)), maps: m.maps.map(x => ({ x, n: norm(x.map + ' ' + mapName(x.map) + ' ' + ((mapInfo(x.map) || {}).sub || '')) })),
    drops: [...m.drops, ...m.prizes].map(d => ({ d, n: norm(d.name) })), meta: norm([m.element, race(m.race), m.size, 'nivel ' + m.level].join(' ')),
  }));
  const skills = Object.entries(FX.skills).map(([aegis, pt]) => ({ aegis, pt, n: norm(pt + ' ' + aegis.replace(/_/g, ' ')) }));
  const pets = PETS.map(x => ({ x, name: norm(x.name + ' ' + x.aegis), bonus: [...(x.bonus.alta || [])], all: petText(x) }));
  SIDX = { items, mobs, skills, pets };
}
function hl(text, toks) { // destaca os termos buscados
  let h = esc(text);
  for (const t of toks) {
    if (t.length < 2) continue;
    const src = norm(text); const out = []; let i = 0, j;
    while ((j = src.indexOf(t, i)) >= 0) { out.push([j, j + t.length]); i = j + t.length; }
    if (!out.length) continue;
    let r = '', p = 0;
    for (const [a, b] of out) { r += esc(text.slice(p, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; p = b; }
    h = r + esc(text.slice(p)); break; // um termo por texto basta
  }
  return h;
}
function search(q) {
  const toks = norm(q).split(/\s+/).filter(Boolean);
  const has = s => toks.every(t => s.includes(t));
  const hasF = (s, ws) => toks.every(t => s.includes(t) || near(t, ws)); // aceita erro de digitação no nome
  const R = { bosses: [], mobs: [], cards: [], items: [], skills: [], pets: [] };
  for (const x of SIDX.items) {
    let score = 0, why = '';
    if (has(x.name)) score = x.name.startsWith(toks[0]) ? 100 : 80;
    else if (hasF(x.name, x.words)) score = 70;
    else {
      const i = x.fxn.findIndex(has);
      if (i >= 0) { score = 60; why = 'Efeito: ' + x.fx[i]; }
      else if (has(x.raw)) { score = 45; why = 'Efeito: ' + (x.fx[0] || 'ver script'); }
      else if (has(x.meta)) { score = 20; why = [x.it.kind, SUB_PT[x.it.sub] || x.it.sub, locText(x.it.loc, x.it.kind)].filter(Boolean).join(' · '); }
      else { const d = x.drops.find(y => has(y.n)); if (d) { score = 30; why = `Cai de ${d.d.name} (${fmtPct(d.d.chance)})`; } }
    }
    if (score) (x.it.kind === 'Carta' ? R.cards : R.items).push({ it: x.it, why, score });
  }
  for (const x of SIDX.mobs) {
    let score = 0, why = '';
    if (has(x.name)) score = x.name.startsWith(toks[0]) ? 100 : 80;
    else if (hasF(x.name, x.words)) score = 70;
    else {
      const mp = x.maps.find(y => has(y.n));
      if (mp) { score = 60; why = `Fica em ${mp.x.map}`; }
      else { const d = x.drops.find(y => has(y.n)); if (d) { score = 40; why = `Dropa ${d.d.name} (${fmtPct(d.d.chance)})`; } else if (has(x.meta)) { score = 10; } }
    }
    if (score) (BY_ID.has(x.m.id) ? R.bosses : R.mobs).push({ m: x.m, why, score });
  }
  for (const y of SIDX.pets) {
    let score = 0;
    if (has(y.name)) score = y.name.startsWith(toks[0]) ? 100 : 80;
    else if (y.bonus.some(b => has(norm(b)))) score = 60;
    else if (has(y.all)) score = 30;
    if (score) R.pets.push({ x: y.x, score });
  }
  R.pets.sort((a, b) => b.score - a.score || a.x.name.localeCompare(b.x.name, 'pt'));
  for (const k of SIDX.skills) if (has(k.n)) {
    const a = k.aegis.toLowerCase(), p = norm(k.pt);
    R.skills.push({ ...k, count: SIDX.items.filter(x => x.raw.includes(a) || x.fxn.some(f => f.includes(p))).length });
  }
  const by = (a, b) => b.score - a.score || (a.it || a.m).name.localeCompare((b.it || b.m).name, 'pt');
  for (const k of ['bosses', 'mobs', 'cards', 'items']) R[k].sort(by);
  return { toks, R };
}
let searchT = null;
function onSearch(v) {
  ui.q = v; ui.more = {};
  clearTimeout(searchT);
  searchT = setTimeout(async () => {
    if (ui.q.trim() && allReady) { await allReady; if (!SIDX) buildIndex(); }
    renderGrid();
  }, 140);
}
function renderResults() {
  if (!SIDX && ALL_BY_ID.size) buildIndex();
  if (!SIDX) { $('#results').innerHTML = '<p class="muted">Carregando a database…</p>'; return; }
  const { toks, R } = search(ui.q);
  const total = R.bosses.length + R.mobs.length + R.cards.length + R.items.length + R.pets.length;
  const q = esc(ui.q.trim());
  if (!total && !R.skills.length) {
    $('#results').innerHTML = `<div class="empty"><strong>Nada encontrado para “${q}”</strong>
      <p>Tente parte do nome, uma skill (Impacto de Tyr), um mapa (gef_dun02), um efeito (Precisão) ou uma classe (Cavaleiro).</p></div>`;
    return;
  }
  const tmap = timerMap();
  const sec = (key, title, list, render, wrapCls, cap) => {
    if (!list.length) return '';
    const n = ui.more[key] ? list.length : Math.min(cap, list.length);
    return `<section class="rs-sec"><h3 class="rs-h">${title} <span>${list.length}</span></h3>
      <div class="${wrapCls}">${list.slice(0, n).map(render).join('')}</div>
      ${list.length > n ? `<button class="linkbtn rs-more" type="button" data-more="${key}">Mostrar todos (${list.length})</button>` : ''}</section>`;
  };
  const why = (w) => w ? hl(w, toks) : '';
  const itemRow = r => {
    const it = r.it, src = (it.droppedBy || []).slice().sort((a, b) => b.chance - a.chance)[0];
    return `<button class="rs-item" type="button" data-item="${it.id}">
      <img class="item-ico" src="img/items/${it.id}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="rs-main"><b>${hl(it.name, toks)}</b>
        <small>${esc([it.kind, SUB_PT[it.sub] || it.sub, it.kind !== 'Arma' ? locText(it.loc, it.kind) : ''].filter(Boolean).join(' · '))}</small>
        ${r.why ? `<span class="rs-why">${why(r.why)}</span>` : ''}</span>
      <span class="rs-src">${src ? `${esc(src.name)}<b>${fmtPct(src.chance)}</b>` : ''}</span></button>`;
  };
  const cardTile = r => {
    const it = r.it, fx = FX.lines(it.script).filter(l => l.t).slice(0, 2).map(l => (l.cond ? l.cond + ': ' : '') + l.t);
    const src = (it.droppedBy || []).slice().sort((a, b) => b.chance - a.chance)[0];
    return `<button class="rs-card" type="button" data-item="${it.id}">
      <img src="img/cards/${it.id}.png" alt="" loading="lazy" onerror="this.src='img/items/${it.id}.png';this.classList.add('ico')">
      <span class="rs-main"><b>${hl(it.name, toks)}</b>
        <span class="rs-why">${r.why && !r.why.startsWith('Cai de') ? why(r.why) : fx.map(esc).join(' · ')}</span>
        <small>${esc(locText(it.loc, 'Carta') ? 'vai em ' + locText(it.loc, 'Carta') : '')}${src ? ` · ${esc(src.name)} ${fmtPct(src.chance)}` : ''}</small></span></button>`;
  };
  const mobRow = r => {
    const m = r.m;
    return `<button class="rs-mob" type="button" data-open="${m.id}">
      <img class="sprite" src="img/mobs/${m.id}.gif" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <span class="rs-main"><b>${hl(m.name, toks)}</b> ${elChip(m.element, m.elementLv)}
        <small>Nv ${m.level} · ${esc(race(m.race))} · ${m.maps.length ? esc(m.maps.slice(0, 3).map(x => mapName(x.map)).join(', ')) + (m.maps.length > 3 ? '…' : '') : 'sem mapa fixo'}</small>
        ${r.why ? `<span class="rs-why">${why(r.why)}</span>` : ''}</span></button>`;
  };
  const skillBox = R.skills.length ? `<div class="rs-skills">${R.skills.slice(0, 4).map(k => `<div class="rs-skill">
      <span class="d-eyebrow">Skill</span><b>${esc(k.pt)}</b><code>${esc(k.aegis)}</code>
      <p>${k.count ? `${k.count} item${k.count > 1 ? 's' : ''} e carta${k.count > 1 ? 's' : ''} mexem nessa skill. Estão aqui embaixo.` : 'Nenhum item ou carta da database mexe nessa skill.'}</p></div>`).join('')}</div>` : '';
  const parts = [
    `<p class="rs-sum">Resultados para “${q}” · ${[R.bosses.length && R.bosses.length + ' MVP/mini', R.cards.length && R.cards.length + ' cartas', R.items.length && R.items.length + ' itens', R.mobs.length && R.mobs.length + ' monstros', R.pets.length && R.pets.length + ' pets'].filter(Boolean).join(' · ') || 'só a skill'}</p>`,
    skillBox,
    sec('bosses', 'MVPs e minibosses', R.bosses, r => mobCard(r.m, tmap, why(r.why)), 'grid', 10),
    sec('cards', 'Cartas', R.cards, cardTile, 'rs-cards', 8),
    sec('items', 'Itens e equipamentos', R.items, itemRow, 'rs-list', 12),
    sec('pets', 'Pets', R.pets, r => petCard(r.x, toks), 'pets', 6),
    sec('mobs', 'Outros monstros', R.mobs, mobRow, 'rs-mobs', 12),
  ];
  $('#results').innerHTML = parts.join('');
}

// ---------------- abas ----------------
function showView() {
  const searching = !!ui.q.trim();
  $('#viewVigil').hidden = searching || ui.view !== 'vigil';
  $('#viewDb').hidden = searching || ui.view !== 'db';
  $('#viewFarm').hidden = searching || ui.view !== 'farm';
  $('#viewReliq').hidden = searching || ui.view !== 'reliq';
  $('#viewResults').hidden = !searching;
  $$('.views button').forEach(b => b.setAttribute('aria-selected', String(!searching && b.dataset.view === ui.view)));
  if (!searching && ui.view === 'db') renderDb();
  if (!searching && ui.view === 'farm') renderFarm();
  if (!searching && ui.view === 'reliq') renderReliq();
}

// ---------------- database completa ----------------
const isW = s => it => it.kind === 'Arma' && s.includes(it.sub);
const locHas = (it, k) => String(it.loc).split(',').map(x => x.trim()).includes(k);
const isA = (...locs) => it => it.kind === 'Armadura' && locs.some(l => locHas(it, l));
const headTier = it => locHas(it, 'Head_Top') ? 'top' : locHas(it, 'Head_Mid') ? 'mid' : 'low';
const DB_CATS = [
  { g: 'Armas', list: [
    ['w-dagger', 'Adagas', isW(['Dagger'])], ['w-1hsword', 'Espadas de 1 mão', isW(['1hSword'])], ['w-2hsword', 'Espadas de 2 mãos', isW(['2hSword'])],
    ['w-1hspear', 'Lanças de 1 mão', isW(['1hSpear'])], ['w-2hspear', 'Lanças de 2 mãos', isW(['2hSpear'])],
    ['w-1haxe', 'Machados de 1 mão', isW(['1hAxe'])], ['w-2haxe', 'Machados de 2 mãos', isW(['2hAxe'])],
    ['w-mace', 'Maças', isW(['Mace'])], ['w-staff', 'Cajados', isW(['Staff', '2hStaff'])], ['w-bow', 'Arcos', isW(['Bow'])],
    ['w-katar', 'Katares', isW(['Katar'])], ['w-knuckle', 'Soqueiras', isW(['Knuckle'])], ['w-musical', 'Instrumentos', isW(['Musical'])],
    ['w-whip', 'Chicotes', isW(['Whip'])], ['w-book', 'Livros', isW(['Book'])],
    ['w-gun', 'Armas de fogo', isW(['Revolver', 'Rifle', 'Shotgun', 'Gatling', 'Grenade'])], ['w-huuma', 'Shurikens Huuma', isW(['Huuma'])] ] },
  { g: 'Equipamentos', list: [
    ['a-top', 'Chapéus (topo)', it => isA('Head_Top', 'Head_Mid', 'Head_Low')(it) && headTier(it) === 'top'],
    ['a-mid', 'Chapéus (meio)', it => isA('Head_Top', 'Head_Mid', 'Head_Low')(it) && headTier(it) === 'mid'],
    ['a-low', 'Chapéus (baixo)', it => isA('Head_Top', 'Head_Mid', 'Head_Low')(it) && headTier(it) === 'low'],
    ['a-armor', 'Armaduras', isA('Armor')], ['a-shield', 'Escudos', isA('Left_Hand')], ['a-garment', 'Capas', isA('Garment')],
    ['a-shoes', 'Sapatos', isA('Shoes')], ['a-acc', 'Acessórios', isA('Both_Accessory', 'Right_Accessory', 'Left_Accessory')] ] },
  { g: 'Batalha Campal', list: [
    ['bg-weapon', 'Armas da BG', it => !!it.shop && it.kind === 'Arma'], ['bg-gear', 'Equipamentos da BG', it => !!it.shop && it.kind !== 'Arma'] ] },
  { g: 'Trajes (visual)', list: [
    ['t-head', 'Trajes de cabeça', isA('Costume_Head_Top', 'Costume_Head_Mid', 'Costume_Head_Low')], ['t-garment', 'Trajes de capa', isA('Costume_Garment')] ] },
  { g: 'Cartas', list: [
    ['c-weapon', 'Cartas de arma', it => it.kind === 'Carta' && locHas(it, 'Right_Hand')], ['c-shield', 'Cartas de escudo', it => it.kind === 'Carta' && locHas(it, 'Left_Hand')],
    ['c-armor', 'Cartas de armadura', it => it.kind === 'Carta' && locHas(it, 'Armor')], ['c-garment', 'Cartas de capa', it => it.kind === 'Carta' && locHas(it, 'Garment')],
    ['c-shoes', 'Cartas de sapato', it => it.kind === 'Carta' && locHas(it, 'Shoes')], ['c-acc', 'Cartas de acessório', it => it.kind === 'Carta' && /Accessory/.test(it.loc)],
    ['c-head', 'Cartas de chapéu', it => it.kind === 'Carta' && /Head_/.test(it.loc)] ] },
  { g: 'Itens', list: [
    ['i-heal', 'Curativos', it => it.kind === 'Curativo'], ['i-use', 'Consumíveis', it => it.kind === 'Consumível'],
    ['i-etc', 'Materiais e diversos', it => it.kind === 'Diversos'], ['i-cash', 'Cash', it => it.kind === 'Cash'], ['i-pet', 'Equipamento de pet', it => it.kind === 'Equipamento de Pet'] ] },
  { g: 'Pets', list: [['p-all', 'Todos os pets', null], ['p-isca', 'Captura com isca', null], ['p-evo', 'Evoluções', null], ['p-comb', 'Combinador de Mascotes', null]] },
  { g: 'Monstros', list: [['m-all', 'Todos os monstros', null], ['m-boss', 'MVPs e minibosses', null]] },
];
const CLASS_FILTER = [['', 'Todas as classes'], ['Knight', 'Cavaleiro / Lorde'], ['Crusader', 'Templário / Paladino'], ['Monk', 'Monge / Mestre'],
  ['Hunter', 'Caçador / Atirador de Elite'], ['Priest', 'Sacerdote / Sumo'], ['Wizard', 'Bruxo / Arquimago'], ['Sage', 'Sábio / Professor'],
  ['Blacksmith', 'Ferreiro / Mestre-Ferreiro'], ['Alchemist', 'Alquimista / Criador'], ['Assassin', 'Mercenário / Algoz'], ['Rogue', 'Arruaceiro / Desordeiro'],
  ['Bard', 'Bardo / Menestrel'], ['Dancer', 'Odalisca / Cigana'], ['SoulLinker', 'Espiritualista'], ['StarGladiator', 'Mestre Taekwon'],
  ['Gunslinger', 'Justiceiro'], ['Ninja', 'Ninja'], ['SuperNovice', 'Super Aprendiz']];
const ORIGIN = { mvp: ['Drop de MVP', 'Cai de MVP. Os mais raros.'], mini: ['Drop de miniboss', 'Cai de miniboss.'],
  comum: ['Drop de monstro comum', 'Cai de monstro que nasce toda hora.'],
  bg: ['Batalha Campal', 'Troca no Erundek (Prontera 109, 190) por emblemas da BG. Sai sem Bônus Aleatório.'], none: ['Sem drop', 'Vem de quest, loja, evento, troca ou cash.'] };
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
function originOf(it) {
  const d = it.droppedBy || [];
  if (!d.length) return it.shop ? 'bg' : 'none';
  if (d.some(x => !x.tag)) return 'comum';
  if (d.some(x => x.tag === 'Miniboss')) return 'mini';
  return 'mvp';
}
let DBC = null; // contagens por categoria
function dbItems(key) {
  for (const g of DB_CATS) for (const [k, , f] of g.list) if (k === key && f) return Object.values(ITEMS).filter(f);
  return [];
}
function allMobs() { return [...DATA.mobs, ...[...ALL_BY_ID.values()].filter(m => !BY_ID.has(m.id))]; }
const DB_ICON = { 'w-dagger': 1213, 'w-1hsword': 1101, 'w-2hsword': 1157, 'w-1hspear': 1404, 'w-2hspear': 1460, 'w-1haxe': 1301, 'w-2haxe': 1351,
  'w-mace': 1519, 'w-staff': 1610, 'w-bow': 1701, 'w-katar': 1252, 'w-knuckle': 1801, 'w-musical': 1901, 'w-whip': 1950, 'w-book': 1550,
  'w-gun': 13100, 'w-huuma': 13300, 'a-top': 2220, 'a-mid': 2201, 'a-low': 2267, 'a-armor': 2316, 'a-shield': 2105, 'a-garment': 2505,
  'a-shoes': 2405, 'a-acc': 2601, 't-head': 5909, 't-garment': 20507, 'c-weapon': 4001, 'c-shield': 4001, 'c-armor': 4001, 'c-garment': 4001,
  'c-shoes': 4001, 'c-acc': 4001, 'c-head': 4001, 'i-heal': 501, 'i-use': 601, 'i-etc': 920, 'i-cash': 12902, 'i-pet': 10006,
  'bg-weapon': 1187, 'bg-gear': 2394,
  'm-all': 'mobs/1002.gif', 'm-boss': 'mobs/1039.gif',
  'p-all': 'sprites/1002.webp', 'p-isca': 'sprites/1063.webp', 'p-evo': 'sprites/1735.webp', 'p-comb': 'sprites/2398.webp' };
const dbIcon = k => { const v = DB_ICON[k]; if (!v) return '<i class="dbi"></i>';
  const src = typeof v === 'number' ? `/img/items/${v}.png` : `/img/${v}`;
  return `<i class="dbi${typeof v === 'number' ? '' : ' mob'}"><img src="${src}" alt="" loading="lazy" onerror="this.remove()"></i>`; };
function renderDbNav() {
  if (!DBC) {
    DBC = {};
    for (const g of DB_CATS) for (const [k] of g.list) DBC[k] = k === 'm-all' ? allMobs().length : k === 'm-boss' ? DATA.mobs.length : k.startsWith('p-') ? petsFor(k).length : dbItems(k).length;
  }
  $('#dbNav').innerHTML = DB_CATS.map(g => `<h4>${g.g}</h4>` + g.list.filter(([k]) => DBC[k]).map(([k, label]) =>
    `<button type="button" data-dbcat="${k}" aria-current="${ui.db.cat === k}">${dbIcon(k)}<b>${label}</b><span>${DBC[k]}</span></button>`).join('')).join('');
}
function dbItemRow(it) {
  const o = originOf(it), src = (it.droppedBy || []).slice().sort((a, b) => b.chance - a.chance)[0];
  const stats = [it.atk ? `ATQ <b>${it.atk}</b>` : '', it.def ? `DEF <b>${it.def}</b>` : '', it.slots ? `<b>${it.slots}</b> slot${it.slots > 1 ? 's' : ''}` : '',
    it.minLv ? `nível <b>${it.minLv}+</b>` : '', it.kind === 'Arma' && it.sub && (ui.q || ['w-staff', 'w-gun'].includes(ui.db.cat)) ? esc(SUB_PT[it.sub] || it.sub) : '',
    it.kind === 'Armadura' && /Head_/.test(it.loc) && /,/.test(it.loc) ? esc(locText(it.loc, it.kind)) : ''].filter(Boolean).join(' · ');
  const fx = FX.short(it.script);
  return `<button class="rs-item" type="button" data-item="${it.id}">
    <img class="item-ico" src="img/items/${it.id}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
    <span class="rs-main"><b>${esc(it.name)}<span class="otag ${o}">${o === 'bg' ? 'BG' : ORIGIN[o][0].replace('Drop de ', '').replace('monstro comum', 'comum').toUpperCase()}</span></b>
      ${stats ? `<span class="db-stats">${stats}</span>` : ''}
      ${fx ? `<span class="rs-why">${esc(fx)}</span>` : ''}</span>
    <span class="rs-src">${src ? `${esc(src.name)}<b>${fmtPct(src.chance)}</b>` : it.shop ? `${esc(it.shop.npc)}<b>${fmtN(it.shop.price)} ${esc(it.shop.emblem)}</b>` : ''}</span></button>`;
}
function dbCardTile(it) {
  const o = originOf(it), src = (it.droppedBy || []).slice().sort((a, b) => b.chance - a.chance)[0];
  const fx = FX.lines(it.script).filter(l => l.t).slice(0, 3).map(l => (l.cond ? l.cond + ': ' : '') + l.t);
  return `<button class="rs-card" type="button" data-item="${it.id}">
    <img src="img/cards/${it.id}.png" alt="" loading="lazy" onerror="this.src='img/items/${it.id}.png';this.classList.add('ico')">
    <span class="rs-main"><b>${esc(it.name)}</b><span class="rs-why">${fx.map(esc).join(' · ') || 'Sem efeito'}</span>
      <small>${src ? `${esc(src.name)} · ${fmtPct(src.chance)}` : 'sem drop'}</small></span></button>`;
}
// ---------------- pets ----------------
const PET_HOW = { isca: ['Captura com isca', 'Use a isca no monstro: quanto menos HP ele tiver, maior a chance.'],
  evolucao: ['Evolução', 'Pela janela do pet (Alt+J), com lealdade alta e os itens da receita na mochila.'],
  combinador: ['Combinador de Mascotes', 'Junte dois ovos no Combinador e sai um destes, sorteado.'],
  outro: ['Outra origem', 'A wiki do Midgard não diz de onde vem (evento, cash ou loja).'] };
const PET_TIERS = [['normal', 'Normal'], ['nenhuma', 'Nenhuma'], ['baixa', 'Baixa'], ['baixissima', 'Baixíssima']];
function petsFor(key) {
  const how = { 'p-isca': 'isca', 'p-evo': 'evolucao', 'p-comb': 'combinador' }[key];
  return PETS.filter(x => !how || x.how === how);
}
const petByName = n => PETS.find(x => x.name === n);
const petText = x => norm([x.name, x.aegis, ...(x.bonus.alta || []), ...PET_TIERS.flatMap(([k]) => x.bonus[k] || []),
  x.lure && x.lure.name, x.food && x.food.name, x.acc && x.acc.name, x.from, ...x.evolve.flatMap(e => [e.to, ...e.recipe.map(r => r.name)]), PET_HOW[x.how][0]].filter(Boolean).join(' '));
function petItem(label, it) {
  return it ? `<p><span>${label}</span><button class="ichip" type="button" data-item="${it.id}"><img src="img/items/${it.id}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'">${esc(it.name)}</button></p>` : '';
}
function petCard(x, toks) {
  const H = t => toks ? hl(t, toks) : esc(t);
  const mob = ALL_BY_ID.get(x.mob) || BY_ID.get(x.mob);
  const where = x.how === 'isca' && mob && mob.maps.length ? mob.maps.slice().sort((a, b) => b.count - a.count).slice(0, 3) : [];
  const others = PET_TIERS.filter(([k]) => (x.bonus[k] || []).length);
  return `<article class="pet" id="pet-${esc(x.aegis)}">
    <div class="pet-art"><img src="img/sprites/${x.mob}.webp" alt="" loading="lazy" onerror="this.src='img/mobs/${x.mob}.gif'"></div>
    <div class="pet-body">
      <div class="pet-h"><h3>${H(x.name)}</h3><span class="ptag ${x.how}">${PET_HOW[x.how][0]}</span></div>
      <div class="pet-req">
        ${x.from ? `<p><span>Evolui de</span><button class="petlink" type="button" data-pet="${esc(x.from)}">${esc(x.from)}</button></p>` : ''}
        ${x.combiner ? '<p><span>Origem</span>Sai do Combinador de Mascotes</p>' : ''}
        ${petItem('Isca', x.lure)}${petItem('Come', x.food)}${petItem('Acessório', x.acc)}
        ${where.length ? `<p><span>Onde capturar</span>${where.map(w => `<button class="petlink" type="button" data-open-mob="${mob.id}" title="${esc(w.map)}">${esc(mapName(w.map))}</button>`).join('<i class="sep">·</i>')}</p>` : ''}
      </div>
      <div class="pet-bonus">
        ${(x.bonus.alta || []).length ? `<p class="pb-h">Lealdade alta</p><ul class="fx">${x.bonus.alta.map(b => `<li>${H(b)}</li>`).join('')}</ul>`
          : `<p class="pb-none">${esc(x.note || 'Sem bônus')}</p>`}
        ${others.length ? `<details class="pb-more"><summary>Outras faixas de lealdade</summary>${others.map(([k, l]) => `<div><b>${l}</b><span>${x.bonus[k].map(H).join(' · ')}</span></div>`).join('')}</details>` : ''}
      </div>
      ${x.evolve.map(e => `<div class="pet-evo">
        <button class="evo-to" type="button" data-pet="${esc(e.to)}"><img src="img/sprites/${e.mob}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span><small>Evolui para</small><b>${esc(e.to)}</b></span></button>
        <ul class="recipe">${e.recipe.map(r => `<li><button type="button" data-item="${r.id}"><img src="img/items/${r.id}.png" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><b>${fmtN(r.qty)}×</b>${esc(r.name)}</button></li>`).join('')}</ul>
      </div>`).join('')}
    </div>
  </article>`;
}
function goPet(name) {
  const x = petByName(name);
  if (!x) return toast('Esse pet não está na lista do Midgard.');
  if ($('#itemDlg').open) $('#itemDlg').close();
  closeDrawers();
  if (ui.q) { ui.q = ''; $('#q').value = ''; }
  ui.view = 'db'; ui.db.cat = 'p-all'; ui.db.pq = '';
  showView(); renderGrid();
  const el = document.getElementById('pet-' + x.aegis);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}
function filterPets(v) {
  ui.db.pq = v;
  const toks = norm(v).split(/\s+/).filter(Boolean);
  let shown = 0;
  $$('#dbMain .pet').forEach(el => { const ok = toks.every(t => el.dataset.s.includes(t)); el.hidden = !ok; shown += ok; });
  $$('#dbMain .tier').forEach(sec => { const n = sec.querySelectorAll('.pet:not([hidden])').length; sec.hidden = !n; const c = sec.querySelector('.tier-h .count'); if (c) c.textContent = n; });
  const c = $('#dbMain .db-head .count'); if (c) c.textContent = shown + ' pets';
}
function renderDb() {
  renderDbNav();
  const key = ui.db.cat;
  const label = DB_CATS.flatMap(g => g.list).find(([k]) => k === key)[1];
  const more = k => ui.more['db:' + k];
  const section = (tierKey, n, title, sub, list, render, wrap) => {
    if (!list.length) return '';
    const cap = more(tierKey) || tierKey.startsWith('p') ? list.length : 60;
    return `<section class="tier"><div class="tier-h">${n ? `<span class="tier-n">${n}</span>` : ''}<div><b>${title}</b><small>${sub}</small></div><span class="count">${list.length}</span></div>
      <div class="${wrap}">${list.slice(0, cap).map(render).join('')}</div>
      ${list.length > cap ? `<button class="linkbtn rs-more" type="button" data-more="db:${tierKey}">Mostrar todos (${list.length})</button>` : ''}</section>`;
  };
  let body = '', total = 0, note = '';
  if (key.startsWith('p-')) {
    const list = petsFor(key).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    total = list.length;
    const card = x => petCard(x).replace('<article class="pet"', `<article class="pet" data-s="${esc(petText(x))}"`);
    if (key === 'p-all') {
      note = 'Todos os pets do Midgard, separados por como se consegue. O bônus cresce com a lealdade (Alt+J). No Midgard o pet nunca foge.';
      body = ['isca', 'evolucao', 'combinador', 'outro'].map(h => section('p' + h, '', PET_HOW[h][0], PET_HOW[h][1], list.filter(x => x.how === h), card, 'pets')).join('');
    } else {
      note = PET_HOW[{ 'p-isca': 'isca', 'p-evo': 'evolucao', 'p-comb': 'combinador' }[key]][1];
      body = section('p' + key, '', label, '', list, card, 'pets');
    }
  } else if (key.startsWith('m-')) {
    let list = key === 'm-boss' ? DATA.mobs.slice() : allMobs();
    if (ui.db.el) list = list.filter(m => m.element === ui.db.el);
    list.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'pt'));
    total = list.length;
    note = 'Separados por faixa de nível. Clique pra ver dano por elemento, carta, drops e mapas.';
    const bands = [[1, 20], [21, 40], [41, 60], [61, 80], [81, 999]];
    body = bands.map(([a, b], i) => section('m' + i, ROMAN[i + 1] || 'V', b === 999 ? `Nível ${a}+` : `Nível ${a} a ${b}`, '',
      list.filter(m => m.level >= a && m.level <= b), m => `<button class="rs-mob" type="button" data-open="${m.id}">
        <img class="sprite" src="img/mobs/${m.id}.gif" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <span class="rs-main"><b>${esc(m.name)}${m.kind ? `<span class="otag ${m.kind === 'mvp' ? 'mvp' : 'mini'}">${m.kind === 'mvp' ? 'MVP' : 'MINI'}</span>` : ''}</b> ${elChip(m.element, m.elementLv)}
          <small>Nv ${m.level} · ${esc(race(m.race))} · ${fmtN(m.hp)} HP · ${m.maps.length ? esc(m.maps.slice(0, 3).map(x => mapName(x.map)).join(', ')) + (m.maps.length > 3 ? '…' : '') : 'sem mapa fixo'}</small>
          ${m.card ? `<span class="rs-why">${esc(m.card.name)} · ${fmtPct(m.card.chance)}</span>` : ''}</span></button>`, 'rs-mobs')).join('');
  } else {
    let list = dbItems(key);
    if (ui.db.cls) list = list.filter(it => !it.classes || !it.classes.length || it.classes.includes('All') || it.classes.includes(ui.db.cls));
    if (ui.db.slot) list = list.filter(it => it.slots > 0);
    const s = ui.db.sort;
    const cmp = s === 'name' ? () => 0 : s === 'atk' ? (a, b) => b.atk - a.atk : s === 'def' ? (a, b) => b.def - a.def : s === 'minLv' ? (a, b) => a.minLv - b.minLv
      : (a, b) => (b.atk - a.atk) || (b.def - a.def);
    list.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name, 'pt'));
    total = list.length;
    const isCard = key.startsWith('c-'), isWeapon = key.startsWith('w-'), isItem = key.startsWith('i-');
    const render = isCard ? dbCardTile : dbItemRow, wrap = isCard ? 'rs-cards' : 'rs-list';
    if (key.startsWith('bg-')) {
      note = 'Troca no Erundek (Prontera 109, 190) por emblemas da Batalha Campal. Vem sem Bônus Aleatório e não sai de monstro.';
      const groups = ['Armas Gloriosas', 'Equipamentos Gloriosos', 'Armas de Bravura', 'Armas Valorosas', 'Armaduras de batalha', 'Manteaus e calçados de batalha', 'Medalhas de Honra'];
      body = groups.map(g => { const l = list.filter(it => it.shop.group === g); return l.length ? section('bg' + g, '', g, (() => { const p = l.map(x => x.shop.price), a = Math.min(...p), b = Math.max(...p); return (a === b ? fmtN(a) : `de ${fmtN(a)} a ${fmtN(b)}`) + ' Emblemas de ' + l[0].shop.emblem; })(), l, render, wrap) : ''; }).join('');
    } else if (isWeapon) {
      note = 'Separadas por tier = nível da arma (IV é o mais forte). Em cada tier, da que bate mais forte pra mais fraca.';
      body = [4, 3, 2, 1, 0].map(l => section('w' + l, ROMAN[l] || '—', l ? `Nível de arma ${l}` : 'Sem nível', l === 4 ? 'Refino seguro até +4' : l === 3 ? 'Refino seguro até +5' : l === 2 ? 'Refino seguro até +6' : l === 1 ? 'Refino seguro até +7' : '',
        list.filter(it => (it.wlv || 0) === l), render, wrap)).join('');
    } else if (isItem) {
      note = 'Em ordem alfabética.';
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
      body = section('i', '', label, '', list, render, wrap);
    } else {
      note = 'Separados por tier de raridade: de onde o item vem. Dentro de cada tier, os de mais DEF/ATQ primeiro.';
      body = ['mvp', 'mini', 'comum', 'bg', 'none'].map(o => section('o' + o, { mvp: 'IV', mini: 'III', comum: 'II', bg: 'BG', none: 'I' }[o], ORIGIN[o][0], ORIGIN[o][1], list.filter(it => originOf(it) === o), render, wrap)).join('');
    }
  }
  const isMob = key.startsWith('m-'), isPet = key.startsWith('p-'), isItemCat = key.startsWith('i-') || key.startsWith('c-') || isPet;
  $('#dbMain').innerHTML = `<div class="db-head"><h2>${esc(label)}</h2><span class="count">${fmtN(total)} ${isMob ? 'monstros' : isPet ? 'pets' : 'itens'}</span></div>
    <p class="db-note">${note}</p>
    <div class="db-tools">
      ${isPet ? `<label class="select grow"><span>Filtrar</span><input type="search" data-petq value="${esc(ui.db.pq || '')}" placeholder="bônus, comida ou nome: crítico, ATQM, esquiva, maçã…"></label>` : ''}
      ${isMob ? `<label class="select"><span>Elemento</span><select data-dbf="el"><option value="">todos</option>${ELEMS.map(e => `<option ${ui.db.el === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>` : ''}
      ${!isMob && !isItemCat ? `<label class="select"><span>Classe</span><select data-dbf="cls">${CLASS_FILTER.map(([v, l]) => `<option value="${v}" ${ui.db.cls === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="check"><input type="checkbox" data-dbf="slot" ${ui.db.slot ? 'checked' : ''}> Só com slot</label>
        <label class="select"><span>Ordem</span><select data-dbf="sort">
          <option value="power" ${ui.db.sort === 'power' ? 'selected' : ''}>Mais forte</option>
          <option value="minLv" ${ui.db.sort === 'minLv' ? 'selected' : ''}>Nível mínimo</option>
          <option value="name" ${ui.db.sort === 'name' ? 'selected' : ''}>Nome</option></select></label>` : ''}
    </div>
    ${body || '<div class="empty-sm">Nada com esses filtros.</div>'}`;
  if (isPet && ui.db.pq) filterPets(ui.db.pq);
}

// ---------------- render: detalhe ----------------
function openDetail(id) {
  const m = BY_ID.get(+id) || ALL_BY_ID.get(+id);
  if (!m) return;
  ui.openId = m.id;
  const tracked = BY_ID.has(m.id);
  const b = bestFor(m), mult = dropMult(), ex = expFor(m);
  const tw = topWeak(m);
  const maxV = Math.max(200, ...ELEMS.map(e => Math.abs(m.elemDmg[e] ?? 100)));

  const erows = ELEMS.map(e => {
    const v = m.elemDmg[e] ?? 100;
    const cls = v === tw.v && v > 100 ? 'best' : v < 0 ? 'cure' : v === 0 ? 'zero' : '';
    const have = S.settings.tools[e] ? `<span class="have" title="${esc(S.settings.tools[e])}">● você tem</span>` : '';
    return `<div class="erow ${cls}" style="--c:${ecss(e)}">
      <span>${esc(e)}${have}</span>
      <span class="bar"><i class="${v < 0 ? 'heal' : ''}" style="width:${Math.abs(v) / maxV * 100}%"></i></span>
      <span class="pct">${v < 0 ? 'cura' : v + '%'}</span></div>`;
  }).join('');

  const card = m.card;
  const cardAdj = card ? adjChance(card.chance) : 0;
  const cardFx = card ? FX.lines((ITEMS[card.id] && ITEMS[card.id].script) || card.script).filter(l => l.t) : [];
  const cardHtml = card ? `<button class="cardbox" type="button" data-item="${card.id}" title="Ver a carta">
      <span class="cb-art"><img src="img/cards/${card.id}.png" alt="" onerror="this.src='img/items/${card.id}.png';this.classList.add('ico')"></span>
      <span class="cb-text"><b class="cb-name">${esc(card.name)}</b>
        <span class="cb-fx">${cardFx.slice(0, 3).map(l => `<span>${l.cond ? esc(l.cond) + ': ' : ''}${esc(l.t)}</span>`).join('') || '<span>Efeito: ver no jogo</span>'}</span>
        <span class="cb-loc">${card.loc ? 'Vai em ' + esc(locText(card.loc, 'Carta')) + ' · ' : ''}clique pra ver a carta</span></span>
      <span class="odds"><b>${fmtPct(cardAdj)}</b>~${fmtN(killsFor(cardAdj))} mortes</span></button>` : '<p class="muted">Esse monstro não tem carta.</p>';

  const drops = m.drops.filter(d => !card || d.name !== card.name).map(d => dropRow(d, true)).join('');
  const prizes = m.prizes.map(d => dropRow(d, false)).join('');
  // drop por script (o servidor não publica a chance)
  const extra = (m.extra || []).map(x => `<tr title="Drop por script do servidor: a chance não é publicada"><td><span class="nm"><img class="item-ico" loading="lazy" src="img/items/${x.id}.png" alt="" onerror="this.style.visibility='hidden'">
    <span>${esc(x.name)}<small>${esc([x.type, x.note].filter(Boolean).join(' · '))}</small></span></span></td><td class="ch">?</td></tr>`).join('');

  const now = Date.now();
  const maps = m.maps.map(({ map, count }) => {
    const r = respawnFor(m, map);
    const t = timers().find(x => x.m.id === m.id && x.map === map);
    const st = !t ? { cls: 'none', txt: 'Sem morte marcada' }
      : t.state === 'alive' ? { cls: 'alive', txt: 'Pode estar vivo' }
      : t.state === 'window' ? { cls: 'window', txt: 'Pode estar vivo · nasce entre ' + hhmm(t.start) + ' e ' + hhmm(t.end) }
      : { cls: 'dead', txt: 'Nasce em ' + dur(t.start - now) };
    const editing = ui.editResp === map;
    // Tempos medidos de verdade (botão "Anunciou" da lápide): quanto depois da morte ele nasceu
    const seen = S.kills.filter(k => k.mobId === m.id && k.map === map && k.spawnAt).sort((a, b) => b.at - a.at).slice(0, 6)
      .map(k => Math.round((k.spawnAt - k.at) / 6e4));
    return `<div class="spawn">
      <div class="sp-top">
        <div class="sp-map"><b>${esc(mapName(map))}</b>${mapRegion(map) ? `<small>${esc(mapRegion(map))}</small>` : ''}<code>${esc(map)}</code><span>${count > 1 ? count + ' no mapa' : '1 no mapa'}</span></div>
        <span class="sp-state ${st.cls}">${st.txt}</span>
      </div>
      <div class="sp-mid">
        <div class="sp-time"><span class="lbl">Renasce em</span><b>${respText(r)}</b>${srcTag(r.src)}</div>
        <div class="sp-actions">
          <button class="linkbtn" type="button" data-edit-resp="${esc(map)}" aria-expanded="${editing}">${editing ? 'Fechar' : 'Ajustar tempo'}</button>
          <button class="btn small" data-kill="${m.id}" data-map="${esc(map)}">Registrar morte</button>
        </div>
      </div>
      ${seen.length ? `<p class="sp-seen">Medido no Midgard: nasceu <b>${seen.join(', ')} min</b> depois da morte${seen.length > 1 ? ` (últimas ${seen.length})` : ''}.</p>` : ''}
      ${editing ? `<div class="sp-edit">
        <label>Mínimo <input type="number" min="0" value="${r.min}" data-resp-min="${esc(map)}"> min</label>
        <label>Máximo <input type="number" min="0" value="${r.max}" data-resp-max="${esc(map)}"> min</label>
        ${r.src === 'seu' ? `<button class="linkbtn" type="button" data-reset-resp="${esc(map)}">Voltar ao padrão</button>` : ''}
        <p class="fine">Se você descobrir o tempo certo no Midgard, mude aqui. Fica salvo só pra este mapa.</p>
      </div>` : ''}
    </div>`;
  }).join('');

  const kills = S.kills.filter(k => k.mobId === m.id).sort((a, b) => b.at - a.at);
  const mine = kills.filter(k => k.by === 'eu').length;

  $('#detailBody').innerHTML = `
    <div class="d-hero">
      <div class="d-portrait"><img class="sprite" src="img/mobs/${m.id}.gif" alt=""></div>
      <div>
        <div class="d-eyebrow">${m.kind === 'mvp' ? 'MVP' : m.kind === 'mini' ? 'Miniboss' : 'Monstro'} · #${m.id} · ${esc(m.aegis)}</div>
        <h2 class="d-name" id="dName">${esc(m.name)}</h2>
        <div class="d-tags">${elChip(m.element, m.elementLv)}<span class="tag">${esc(race(m.race))}</span><span class="tag">${esc(m.size)}</span><span class="tag">Nível ${m.level}</span></div>
        ${tracked ? `<div class="d-actions">
          <button class="btn" data-kill="${m.id}">Registrar morte</button>
          <button class="btn ghost" data-fav="${m.id}">${S.favs.includes(m.id) ? '★ Favorito' : '☆ Favoritar'}</button>
        </div>` : ''}
      </div>
    </div>
    <div class="statrow">
      <div class="stat"><span>HP</span><b>${fmtN(m.hp)}</b></div>
      <div class="stat"><span>Ataque</span><b>${fmtN(m.atk)}</b></div>
      <div class="stat"><span>Defesa</span><b>${m.def}</b></div>
      <div class="stat"><span>EXP base</span><b>${fmtN(ex.base)}</b>${ex.mult !== 1 ? `<small>tabela 40x: ${fmtN(m.exp)}</small>` : ''}</div>
      <div class="stat"><span>EXP classe</span><b>${fmtN(ex.job)}</b></div>
    </div>
    ${b ? `<div class="advice"><p>Com o teu arsenal, bata com <b style="color:${ecss(b.e)}">${esc(b.e)}</b>: <b>${b.v}%</b> de dano.</p>
      <p class="fine">${esc(b.tool)}${tw.v > b.v ? ` · O ponto fraco dele é ${esc(tw.e)} (${tw.v}%), que você não tem no arsenal.` : ''}</p></div>` : ''}

    <h3 class="h3">Dano que ele recebe por elemento</h3>
    <div class="elemtable">${erows}</div>

    <h3 class="h3">Carta</h3>
    ${cardHtml}

    <h3 class="h3">Drops ${mult !== 1 ? `<span class="pill">×${mult.toFixed(2).replace('.', ',')} com bônus</span>` : ''}</h3>
    <table class="drops"><thead><tr><th>Item</th><th style="text-align:right">Chance</th></tr></thead><tbody>${drops}${extra}</tbody></table>
    ${prizes ? `<h3 class="h3">Prêmio de MVP</h3><p class="fine">Vai direto pra mochila de quem leva o MVP. Sai um item só e não muda com bônus.</p>
      <table class="drops"><tbody>${prizes}</tbody></table>` : ''}

    ${tracked ? `<h3 class="h3">Onde fica e quando renasce</h3>
    <div class="spawns">${maps}</div>

    <h3 class="h3">Mortes registradas${kills.length ? ` <span class="h3-count">${kills.length} · ${mine} suas</span>` : ''}</h3>
    ${kills.length ? `<div class="klist">${kills.slice(0, 30).map(killItem).join('')}</div>`
      : '<div class="empty-sm">Nenhuma morte desse monstro ainda. Quando ele cair, use <b>Registrar morte</b> no mapa certo.</div>'}`
    : `<h3 class="h3">Onde fica</h3>
    ${m.maps.length ? `<div class="maplist">${m.maps.map(x => `<span><b>${esc(mapName(x.map))}</b> <code>${esc(x.map)}</code> ${x.count > 1 ? x.count + ' no mapa' : '1 no mapa'}</span>`).join('')}</div>`
      : '<div class="empty-sm">Não nasce solto em nenhum mapa (aparece em instância, evento ou invocação).</div>'}`}`;
  openDrawer('#detail');
}
const hm = min => { const h = Math.floor(min / 60), m = min % 60; return h ? h + 'h' + (m ? pad(m) : '') : m + ' min'; };
const respText = r => r.min === r.max ? hm(r.min) : hm(r.min) + ' a ' + hm(r.max);
const SRC_TIP = { wiki: 'Confirmado pela wiki do Midgard', oficial: 'Padrão do Ragnarok oficial. Pode ser diferente no Midgard', estimativa: 'Sem dado: é um chute. Ajuste se souber', seu: 'Você ajustou este tempo' };
const srcTag = src => `<span class="src ${src}" title="${SRC_TIP[src] || ''}">${src === 'seu' ? 'seu ajuste' : src}</span>`;
function fmtPct(p) { return (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p >= .1 ? p.toFixed(2) : p.toFixed(3)).replace('.', ',') + '%'; }
function dropRow(d, boost) {
  const adj = boost ? adjChance(d.chance) : d.chance;
  const up = boost && adj !== d.chance;
  const desc = describe(d.script);
  const extra = [d.type, d.loc && LOC[d.loc] ? LOC[d.loc] : '', desc].filter(Boolean).join(' · ');
  return `<tr class="clickable" ${d.id ? `data-item="${d.id}"` : ''} data-item-name="${esc(d.name)}" tabindex="0" title="Ver detalhes do item"><td><span class="nm">${d.id ? `<img class="item-ico" loading="lazy" src="img/items/${d.id}.png" alt="" onerror="this.style.visibility='hidden'">` : '<span class="item-ico"></span>'}
    <span>${esc(d.name)}<small>${esc(extra)}</small></span></span></td>
    <td class="ch">${up ? `<span class="base">${fmtPct(d.chance)}</span><span class="up">${fmtPct(adj)}</span>` : fmtPct(adj)}</td></tr>`;
}
function killItem(k) {
  const m = BY_ID.get(k.mobId);
  const who = k.by === 'eu' ? '<span class="who-me">você</span>' : `<span class="who-other">${esc(k.player || 'outro jogador')}</span>`;
  return `<div class="kitem">
    <img class="sprite" src="img/mobs/${k.mobId}.gif" alt="">
    <div><div class="k-main"><b>${esc(m ? m.name : '#' + k.mobId)}</b> · ${esc(mapName(k.map))} <code>${esc(k.map)}</code></div>
      <div class="k-sub">${dayLabel(k.at)} às ${hhmm(k.at)} · morto por ${who}${k.note ? ' · ' + esc(k.note) : ''}</div></div>
    <button data-delkill="${k.id}" aria-label="Apagar registro" title="Apagar registro">×</button></div>`;
}

// ---------------- farm de zeny ----------------
// Cruza: monstros de cada mapa (quantos nascem) × chance de drop (com seus bônus) × preço no NPC
// (metade da compra, +24% com Super Faturar 10) ou o preço que você viu no Leilão (−5% de taxa).
// Zeny/hora = zeny por kill × kills por hora; kills por hora sai do HP do monstro, do seu dano
// por segundo, do elemento que você usa contra ele e do tempo andando até o próximo.
let FARM = null, farmReady = null;
const FARM_DEF = { who: 'atirador', dps: { atirador: 4500, lorde: 6000 }, gap: { atirador: 1, lorde: 4 }, oc: true, mine: true, tab: 'fam', open: '', q: '', iq: '', minN: 20 };
const ARROW = { 'Neutro': 'Flecha de Aço', 'Água': 'Flecha de Cristal', 'Terra': 'Flecha de Pedra', 'Fogo': 'Flecha de Fogo', 'Vento': 'Flecha de Vento',
  'Veneno': 'Flecha Enferrujada', 'Sagrado': 'Flecha de Prata', 'Sombrio': 'Flecha Sombria', 'Fantasma': 'Flecha Imaterial' };
const WHO = { atirador: 'Atirador de Elite', lorde: 'Lorde' };
// farms clássicos: mapa + monstros que são o alvo
const FAMOUS = [
  ['mosk_dun03', ['Mavka'], 'Mavka'],
  ['gon_dun01', ['Pessegueira Encantada', 'Zipper'], 'Geleia Real e Mel'],
  ['gefenia02', ['Violy'], 'Violy'],
  ['in_sphinx5', ['Pasana'], 'Pasana'],
  ['ein_dun02', ['Obsidiana', 'Mineral'], 'Obsidiana e Mineral'],
  ['tha_t02', ['Mímico Antigo'], 'Mímico Antigo'],
  ['gl_dun02', ['Majoruros'], 'Majoruros'],
  ['juperos_01', ['Venatu'], 'Venatu'],
  ['yuno_fild08', ['Grand Peco'], 'Grand Peco'],
  ['ice_dun03', ['Titã de Gelo'], 'Titã de Gelo'],
  ['mag_dun01', ['Estrondo'], 'Estrondo'],
  ['ve_fild04', ['Lobo do Deserto'], 'Lobo do Deserto'],
  ['pay_fild11', ['Nove Caudas'], 'Nove Caudas'],
  ['nif_fild01', ['Mascarado'], 'Mascarado'],
  ['odin_tem02', ['Skogul', 'Frus'], 'Skogul e Frus'],
  ['gl_knt02', ['Raydric', 'Khalitzburg'], 'Raydric (Elunium)'],
  ['gl_sew04', ['Anolian'], 'Anolian (Oridecon)'],
  ['c_tower3', ['Alarme'], 'Alarme (Oridecon)'],
];
// itens que players costumam comprar (sugestão inicial da aba "Onde cai cada item")
const WANTED = [526, 518, 985, 984, 757, 756, 717, 603, 7063, 1059];

const fcfg = () => { const f = { ...FARM_DEF, ...(S.settings.farm || {}) }; f.dps = { ...FARM_DEF.dps, ...(f.dps || {}) };
  if (f.dps.atirador === 3000 && f.dps.lorde === 4000) f.dps = { ...FARM_DEF.dps }; // padrão antigo, nunca mexido
  f.gap = { ...FARM_DEF.gap, ...(f.gap && typeof f.gap === 'object' ? f.gap : {}) }; return f; };
const fset = patch => { S.settings.farm = { ...fcfg(), ...patch }; save(); };
const zz = n => { n = Math.round(n); return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace('.', ',') + 'kk' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : fmtN(n); };
const itemImg = id => `<img class="item-ico" loading="lazy" src="img/items/${id}.png" alt="" onerror="this.onerror=null;this.src='https://static.divine-pride.net/images/items/item/${id}.png'">`;
const mobImg = id => `<img class="sprite" loading="lazy" src="img/mobs/${id}.gif" alt="" onerror="this.onerror=null;this.src='https://midgardeternal.com.br/sprites/mobs/${id}.webp'">`;

function loadFarm() {
  if (!farmReady) farmReady = fetch('data/farm.json').then(r => r.json()).then(j => { FARM = j; }).catch(() => { FARM = null; });
  return farmReady;
}
const fItem = id => FARM.items[id] || ['#' + id, '', 0, 0];
const fMob = id => { const m = FARM.mobs[id]; return m && { id: +id, name: m[0], lv: m[1], hp: m[2], el: m[3], elv: m[4], race: m[5], size: m[6], ed: m[7], drops: m[8] }; };
// quanto 1 unidade do item rende pra você
function unitValue(id) {
  const f = fcfg(), it = fItem(id);
  const mine = f.mine && S.prices && +S.prices[id];
  if (mine) return { z: mine * .95, src: 'leilao' };
  return { z: it[3] * (f.oc ? 1.24 : 1), src: 'npc' };
}
// elementos que o char tem pra bater
function elemsFor(who) {
  if (who === 'atirador') return Object.keys(ARROW);
  return ELEMS.filter(e => e === 'Neutro' || S.settings.tools[e]);
}
const toolName = (who, e) => who === 'atirador' ? ARROW[e] : (S.settings.tools[e] || 'arma neutra');
// zeny e peso por kill de um monstro, contando só o que vai na lista de alootid
function mobLoot(m) {
  const rows = m.drops.map(([id, ch]) => {
    const it = fItem(id), c = adjChance(ch) / 100, v = unitValue(id);
    return { id, name: it[0], type: it[1], w: it[2], chance: c * 100, unit: v.z, src: v.src, z: it[1] === 'Carta' ? 0 : c * v.z, wt: c * it[2] };
  });
  return rows;
}
// junta os monstros do mapa (ou só os alvos) e calcula tudo pro char escolhido
function farmCalc(map, focus) {
  const f = fcfg(), who = f.who, dps = Math.max(1, +f.dps[who] || 1), gap = Math.max(0, +f.gap[who] || 0);
  let list = (FARM.maps[map] || []).map(([id, c]) => ({ m: fMob(id), c })).filter(x => x.m);
  const all = list;
  if (focus && focus.length) { const fl = list.filter(x => focus.includes(x.m.name)); if (fl.length) list = fl; }
  const n = list.reduce((a, x) => a + x.c, 0);
  if (!n) return null;
  // poucos alvos no mapa = mais tempo andando até achar o próximo (60 no mapa é a referência)
  const gapEff = gap * Math.min(4, Math.max(.5, 60 / n));
  // melhor elemento pro mapa inteiro (você não troca de flecha a cada monstro)
  let best = null;
  for (const e of elemsFor(who)) {
    const ei = ELEMS.indexOf(e);
    const t = list.reduce((a, x) => a + x.c * (x.m.hp / (dps * Math.max(1, x.m.ed[ei]) / 100) + gapEff), 0) / n;
    const pct = list.reduce((a, x) => a + x.c * x.m.ed[ei], 0) / n;
    if (!best || t < best.t) best = { e, t, pct };
  }
  // itens agregados por kill no mapa
  const agg = new Map();
  for (const x of list) for (const r of mobLoot(x.m)) {
    const a = agg.get(r.id) || { ...r, chance: 0, z: 0, wt: 0, from: [] };
    a.chance += r.chance * x.c / n; a.z += r.z * x.c / n; a.wt += r.wt * x.c / n;
    if (!a.from.includes(x.m.name)) a.from.push(x.m.name);
    agg.set(r.id, a);
  }
  const items = [...agg.values()];
  const cards = items.filter(r => r.type === 'Carta').sort((a, b) => b.chance - a.chance).slice(0, 3);
  const loot = items.filter(r => r.type !== 'Carta' && r.z > 0).sort((a, b) => b.z - a.z).slice(0, 10 - cards.length);
  const zKill = loot.reduce((a, r) => a + r.z, 0), wKill = loot.reduce((a, r) => a + r.wt, 0);
  const kph = 3600 / best.t;
  const avgHp = list.reduce((a, x) => a + x.c * x.m.hp, 0) / n;
  return { map, list, all, n, gapEff, best, items, loot, cards, zKill, wKill, kph, zph: zKill * kph, wph: wKill * kph, avgHp, who };
}
function alootBlock(r) {
  const ids = [...r.loot, ...r.cards];
  const line = (cmd, label, id) => `<li><button class="aloot" type="button" data-copy="${esc(cmd)}" title="Copiar ${esc(cmd)}" aria-label="Copiar ${esc(cmd)}"><img src="img/items/909.png" alt=""></button><code>${esc(cmd)}</code><span>${esc(label)}</span>${id ? itemImg(id) : ''}</li>`;
  return `<div class="aloot-box"><div class="aloot-h"><b>Lista de alootid</b><small>Clique no Jellopy pra copiar e cole no chat do jogo. O jogo guarda até 10 itens.</small>
      <button class="btn ghost small" type="button" data-copy="${esc(['@alootid reset', ...ids.map(x => '@alootid +' + x.id)].join('\n'))}">Copiar tudo</button></div>
    <ul>${line('@alootid reset', 'limpa a lista antiga')}${ids.map(x => line('@alootid +' + x.id, x.name, x.id)).join('')}</ul></div>`;
}
const priceTag = r => r.src === 'leilao' ? `<span class="ptag2 mine" title="Preço que você digitou, já sem os 5% do Leilão">seu preço</span>` : '';
function lootTable(r, withPrice) {
  const rows = [...r.loot, ...r.cards].map(x => `<tr>
      <td><span class="nm">${itemImg(x.id)}<span>${esc(x.name)}<small>${esc(x.type)}${x.from.length ? ' · ' + esc(x.from.slice(0, 3).join(', ')) : ''}</small></span></span></td>
      <td class="ch">${fmtPct(x.chance)}</td>
      <td class="ch">${x.type === 'Carta' ? '<span class="dim">vende pra player</span>' : fmtN(Math.round(x.unit)) + 'z ' + priceTag(x)}</td>
      <td class="ch"><b>${x.type === 'Carta' ? '—' : fmtN(Math.round(x.z)) + 'z'}</b></td>
      ${withPrice ? `<td class="ch"><input class="pin" type="number" min="0" step="100" inputmode="numeric" placeholder="—" value="${S.prices && S.prices[x.id] ? S.prices[x.id] : ''}" data-price="${x.id}" aria-label="Preço no Leilão de ${esc(x.name)}"></td>` : ''}</tr>`).join('');
  return `<table class="drops ftable"><thead><tr><th>Item</th><th class="ch">Chance/kill</th><th class="ch">Vale cada</th><th class="ch">Por kill</th>${withPrice ? '<th class="ch" title="Quanto vende no Leilão. Deixe vazio pra usar o NPC">Leilão</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`;
}
function hitLine(r) {
  const f = fcfg(), pct = Math.round(r.best.pct);
  return `<span class="fhit" style="--c:${ecss(r.best.e)}"><b>${esc(WHO[f.who])}:</b> ${esc(toolName(f.who, r.best.e))} <em>${pct}%</em></span>`;
}
function famousCard(def) {
  const [map, focus, title] = def;
  const r = farmCalc(map, focus);
  if (!r) return '';
  const main = r.list.slice().sort((a, b) => b.c - a.c)[0].m;
  const others = r.all.filter(x => !r.list.includes(x)).sort((a, b) => b.c - a.c).slice(0, 3);
  const top = r.loot.slice(0, 3);
  return `<article class="fcard" data-z="${r.zph}">
    <header>
      <button class="fsprite" type="button" data-open="${main.id}" title="Ver ${esc(main.name)}">${mobImg(main.id)}</button>
      <div><h3>${esc(title)}</h3><p class="fmap"><b>${esc(mapName(map))}</b> <code>${esc(map)}</code></p>
        <p class="fmobs">${r.list.map(x => `<span>${esc(x.m.name)} <i>×${x.c}</i> · Nv ${x.m.lv} · ${fmtN(x.m.hp)} HP · ${elChip(x.m.el, x.m.elv)}</span>`).join('')}</p></div>
    </header>
    <div class="fnums"><div><b>${zz(r.zKill)}</b><small>zeny por kill</small></div><div class="hot"><b>${zz(r.zph)}</b><small>por hora (≈)</small></div><div><b>${fmtN(Math.round(r.kph))}</b><small>kills/hora</small></div></div>
    <p class="fpays"><span>O que paga</span>${top.map(x => `${itemImg(x.id)}<b>${esc(x.name)}</b> <i>${fmtPct(x.chance)}</i>`).join('<i class="sep">·</i>')}</p>
    <p class="fhitrow">${hitLine(r)}${others.length ? `<span class="falso">No mapa também: ${others.map(x => esc(x.m.name) + ' ×' + x.c).join(', ')}</span>` : ''}</p>
    ${alootBlock(r)}
  </article>`;
}
function mapRow(r, i) {
  const open = fcfg().open === r.map;
  const mobs = r.list.slice().sort((a, b) => b.c - a.c);
  return `<div class="frow${open ? ' open' : ''}">
    <button class="frow-h" type="button" data-fmap="${esc(r.map)}" aria-expanded="${open}">
      <span class="frank">${i + 1}</span>
      <span class="fname"><b>${esc(mapName(r.map))}</b><code>${esc(r.map)}</code></span>
      <span class="fmini">${mobs.slice(0, 4).map(x => `<span title="${esc(x.m.name)} ×${x.c}">${mobImg(x.m.id)}</span>`).join('')}<small>${esc(mobs.slice(0, 2).map(x => x.m.name).join(', '))}${mobs.length > 2 ? '…' : ''}</small></span>
      <span class="fc hot"><b>${zz(r.zph)}</b><small>por hora</small></span>
      <span class="fc"><b>${zz(r.zKill)}</b><small>por kill</small></span>
      <span class="fc fhp"><b>${zz(r.avgHp)}</b><small>HP médio</small></span>
      <span class="fc fwt"><b>${zz(r.wph)}</b><small>peso/hora</small></span>
    </button>
    ${open ? `<div class="frow-b">
      <div class="fmoblist">${mobs.map(x => `<button class="rs-mob" type="button" data-open="${x.m.id}">${mobImg(x.m.id)}<span><b>${esc(x.m.name)} <i>×${x.c}</i></b><small>Nv ${x.m.lv} · ${fmtN(x.m.hp)} HP · ${esc(x.m.el)} ${x.m.elv}</small></span></button>`).join('')}</div>
      <p class="fhitrow">${hitLine(r)}<span class="falso">${fmtN(Math.round(r.kph))} kills/hora no seu ritmo · ${r.n} monstros no mapa</span></p>
      <div class="fsplit">${lootTable(r, true)}${alootBlock(r)}</div></div>` : ''}
  </div>`;
}
function itemFarm(id) {
  const f = fcfg(), out = [];
  for (const map of Object.keys(FARM.maps)) {
    const r = farmCalc(map);
    if (!r || r.n < 5) continue;
    const x = r.items.find(y => y.id === +id);
    if (!x || !x.chance) continue;
    out.push({ r, x, perH: x.chance / 100 * r.kph });
  }
  return out.sort((a, b) => b.perH - a.perH).slice(0, 5);
}
function itemCard(id) {
  const it = fItem(id), v = unitValue(id), best = itemFarm(id);
  if (!best.length) return '';
  const npc = it[3] * (fcfg().oc ? 1.24 : 1);
  return `<article class="icard">
    <header>${itemImg(id)}<div><h3>${esc(it[0])}</h3><small>${esc(it[1])} · peso ${String(it[2]).replace('.', ',')} · NPC ${fmtN(Math.round(npc))}z${fcfg().oc ? ' (com Super Faturar)' : ''}</small></div>
      <label class="pin-l">Vende no Leilão por<input class="pin" type="number" min="0" step="100" inputmode="numeric" placeholder="preço" value="${S.prices && S.prices[id] ? S.prices[id] : ''}" data-price="${id}"></label></header>
    <table class="drops ftable"><thead><tr><th>Onde farmar</th><th class="ch">Chance/kill</th><th class="ch">Por hora (≈)</th><th class="ch">Zeny/hora deste item</th></tr></thead><tbody>
    ${best.map(b => `<tr class="clickable" data-goto-map="${esc(b.r.map)}" tabindex="0" title="Abrir este mapa no ranking"><td><span class="nm">${mobImg((b.r.list.find(x => x.m.name === b.x.from[0]) || b.r.list[0]).m.id)}<span>${esc(mapName(b.r.map))} <code>${esc(b.r.map)}</code><small>${esc(b.x.from.join(', '))}</small></span></span></td>
      <td class="ch">${fmtPct(b.x.chance)}</td><td class="ch">${fmtN(Math.round(b.perH))} un.</td><td class="ch"><b>${zz(b.perH * v.z)}</b>${v.src === 'leilao' ? ' ' + priceTag(v) : ''}</td></tr>`).join('')}
    </tbody></table></article>`;
}
function renderFarm() {
  const el = $('#farmMain');
  if (!FARM) {
    el.innerHTML = '<p class="section-note">Carregando os dados de farm…</p>';
    loadFarm().then(() => { if (FARM) renderFarm(); else el.innerHTML = '<p class="section-note">Não achei os dados de farm. Rode “Atualizar agora” em Ajustes.</p>'; });
    return;
  }
  const f = fcfg();
  const tabs = [['fam', 'Farms famosos'], ['maps', 'Melhores mapas'], ['items', 'Onde cai cada item']];
  let body = '';
  if (f.tab === 'fam') {
    const cards = FAMOUS.map(d => ({ d, r: farmCalc(d[0], d[1]) })).filter(x => x.r).sort((a, b) => b.r.zph - a.r.zph);
    body = `<p class="section-note">Ordenados pelo que rendem por hora com o seu ${esc(WHO[f.who])}. Mude o char ou o dano lá em cima e a ordem muda.</p>
      <div class="fcards">${cards.map(x => famousCard(x.d)).join('')}</div>`;
  } else if (f.tab === 'maps') {
    const q = f.q.trim().toLowerCase();
    let rows = Object.keys(FARM.maps).map(m => farmCalc(m)).filter(r => r && r.n >= f.minN);
    if (q) rows = rows.filter(r => (r.map + ' ' + mapName(r.map) + ' ' + r.list.map(x => x.m.name).join(' ')).toLowerCase().includes(q));
    rows.sort((a, b) => b.zph - a.zph);
    body = `<div class="db-tools"><label class="grow"><span class="sr">Filtrar mapas</span><input type="search" data-fq value="${esc(f.q)}" placeholder="Filtrar por mapa ou monstro (ex: Juperos, Geffenia, Mímico)"></label>
        <label class="select"><span>Mapas com pelo menos</span><select data-fset="minN">${[5, 20, 50, 100].map(v => `<option value="${v}"${+f.minN === v ? ' selected' : ''}>${v} monstros</option>`).join('')}</select></label></div>
      <p class="section-note">${rows.length} mapas, do que mais rende por hora pro que menos. Clique num mapa pra ver os monstros, o que cada item vale e a lista de alootid.</p>
      <div class="frows">${rows.slice(0, f.q ? 80 : 60).map(mapRow).join('')}</div>`;
  } else {
    const q = f.iq.trim().toLowerCase();
    let ids;
    if (q) {
      const dropped = new Set(Object.values(FARM.mobs).flatMap(m => m[8].map(d => d[0])));
      ids = [...dropped].filter(id => fItem(id)[0].toLowerCase().includes(q) && fItem(id)[1] !== 'Carta').slice(0, 12);
    } else ids = WANTED.filter(id => FARM.items[id]);
    body = `<div class="db-tools"><label class="grow"><span class="sr">Buscar item</span><input type="search" data-fiq value="${esc(f.iq)}" placeholder="Qual item você quer farmar? (ex: Geleia Real, Elunium, Pena Macia)"></label></div>
      <p class="section-note">${q ? '' : 'Itens que players costumam comprar. '}Digite quanto o item vende no Leilão: o programa passa a usar esse preço (tirando os 5% de taxa) no ranking e nos famosos.</p>
      <div class="icards">${ids.map(itemCard).join('') || '<p class="section-note">Nenhum monstro comum dropa esse item.</p>'}</div>`;
  }
  const dpsNow = f.dps[f.who];
  el.innerHTML = `<div class="db-head"><h2>Farm de zeny</h2><span class="count">${Object.keys(FARM.maps).length} mapas · ${Object.keys(FARM.mobs).length} monstros cruzados</span></div>
    <div class="fsetup">
      <div class="seg" role="tablist" aria-label="Char">${Object.entries(WHO).map(([k, v]) => `<button role="tab" type="button" data-fwho="${k}" aria-selected="${f.who === k}">${v}</button>`).join('')}</div>
      <label class="fin"><span>Dano por segundo</span><input type="number" min="100" step="100" data-fset="dps" value="${dpsNow}"></label>
      <label class="fin" title="Num mapa com 60 monstros. Com menos monstros o programa conta mais tempo procurando"><span>Segundos até achar o próximo</span><input type="number" min="0" max="60" step="1" data-fset="gap" value="${f.gap[f.who]}"></label>
      <label class="check"><input type="checkbox" data-fset="oc"${f.oc ? ' checked' : ''}> Super Faturar 10 (+24% no NPC)</label>
      <label class="check"><input type="checkbox" data-fset="mine"${f.mine ? ' checked' : ''}> Usar meus preços do Leilão</label>
      <p class="fhint">Dano por segundo = HP do monstro ÷ segundos que você leva pra matar ele. ${f.who === 'atirador' ? 'O Atirador usa a melhor flecha pro mapa e, atirando de longe com Asa de Mosca infinita, perde pouco tempo entre um monstro e outro.' : 'O Lorde usa o seu arsenal (Ajustes › Seu arsenal) e anda até cada monstro, então perde mais tempo entre um e outro.'} Cada char guarda o seu dano e o seu tempo. Mapa com poucos alvos conta mais tempo procurando. Chances já contam seus bônus de drop. O Super Faturar só vale vendendo com o char que tem o anel.</p>
    </div>
    <nav class="seg ftabs" role="tablist" aria-label="Farm">${tabs.map(([k, v]) => `<button role="tab" type="button" data-ftab="${k}" aria-selected="${f.tab === k}">${v}</button>`).join('')}</nav>
    ${body}`;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (_) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
}
function bindFarm() {
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]');
    if (c) { copyText(c.dataset.copy); const n = c.dataset.copy.split('\n').length; c.classList.add('copied'); setTimeout(() => c.classList.remove('copied'), 900);
      return toast(n > 1 ? `Copiei ${n} linhas. No jogo, cole uma linha por vez no chat.` : `Copiado: ${c.dataset.copy}`); }
    const w = e.target.closest('[data-fwho]'); if (w) { fset({ who: w.dataset.fwho }); return renderFarm(); }
    const t = e.target.closest('[data-ftab]'); if (t) { fset({ tab: t.dataset.ftab }); return renderFarm(); }
    const m = e.target.closest('[data-fmap]'); if (m) { fset({ open: fcfg().open === m.dataset.fmap ? '' : m.dataset.fmap }); return renderFarm(); }
    const g = e.target.closest('[data-goto-map]');
    if (g) { fset({ tab: 'maps', open: g.dataset.gotoMap, q: g.dataset.gotoMap }); renderFarm(); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
  });
  document.addEventListener('change', e => {
    const k = e.target.dataset.fset;
    if (k) {
      const f = fcfg();
      if (k === 'dps') fset({ dps: { ...f.dps, [f.who]: Math.max(100, +e.target.value || 100) } });
      else if (k === 'gap') fset({ gap: { ...f.gap, [f.who]: Math.max(0, +e.target.value || 0) } });
      else if (k === 'minN') fset({ minN: +e.target.value });
      else fset({ [k]: e.target.checked });
      return renderFarm();
    }
    const p = e.target.dataset.price;
    if (p) {
      S.prices = S.prices || {};
      const v = Math.max(0, Math.round(+e.target.value || 0));
      if (v) S.prices[p] = v; else delete S.prices[p];
      save(); renderFarm();
      toast(v ? `${fItem(p)[0]}: ${fmtN(v)}z no Leilão (você recebe ${fmtN(Math.round(v * .95))}z).` : `${fItem(p)[0]}: voltou pro preço do NPC.`);
    }
  });
  let qt = null;
  document.addEventListener('input', e => {
    const k = e.target.matches('[data-fq]') ? 'q' : e.target.matches('[data-fiq]') ? 'iq' : null;
    if (!k) return;
    clearTimeout(qt);
    qt = setTimeout(() => { fset({ [k]: e.target.value }); const pos = e.target.selectionStart; renderFarm();
      const inp = $(k === 'q' ? '[data-fq]' : '[data-fiq]'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); } }, 250);
  });
}

// ---------------- relíquias (Artesão de Relíquias, Prontera 188,216) ----------------
// Receitas lidas da wiki do Midgard (build/reliquias.js). Pra cada material: quem dropa, chance com
// os seus bônus, mapa e quantos kills faltam pelo que você já tem. "Tenho" é por material, não por
// relíquia: a mesma Tintura Preta conta pra todas as receitas que pedem.
let RELIQ = null, reliqReady = null;
const REL_DEF = { pos: 'all', q: '', doing: {}, have: {}, only: false, sort: 'npc' };
const REL_POS = [['all', 'Todas'], ['Topo', 'Topo'], ['Meio', 'Meio'], ['Baixo', 'Baixo'], ['Acessório', 'Acessório']];
const rcfg = () => ({ ...REL_DEF, ...(S.settings.reliq || {}) });
const rset = patch => { S.settings.reliq = { ...rcfg(), ...patch }; save(); };
function loadReliq() {
  if (!reliqReady) reliqReady = fetch('data/reliquias.json', { cache: 'no-store' }).then(r => r.json()).then(j => { RELIQ = j; }).catch(() => { RELIQ = null; });
  return reliqReady;
}
const rHave = (cfg, m) => Math.max(0, +(cfg.have[m.id || m.name] || 0));
function relProgress(cfg, r) {
  let need = 0, got = 0, done = 0;
  for (const m of r.mats) { const h = Math.min(m.qty, rHave(cfg, m)); need += m.qty; got += h; if (h >= m.qty) done++; }
  return { pct: need ? got / need : 0, done, total: r.mats.length };
}
const relClasses = r => !r.classes.length || r.classes.includes('All') ? 'todas as classes' : r.classes.join(', ');
// efeito em pedaços curtos: quebra em vírgula/ponto e vírgula, e em " e " só quando o lado esquerdo termina em número
function relFx(t) {
  const parts = String(t || '').split(/;\s*|,\s*/).flatMap(p => p.split(/(?<=[\d%])\s+e\s+(?=\S)/)).map(x => x.trim()).filter(Boolean);
  // pedaço sem número ("sem somar com Aumentar Agilidade", "combina com...") completa o anterior
  return parts.reduce((a, p) => { if (a.length && !/[\d%]/.test(p) && /^[a-zà-ú]/.test(p)) a[a.length - 1] += ', ' + p; else a.push(p); return a; }, []);
}
const isDye = m => !m.from.length && /^Tintura/i.test(m.name);
function relSource(cfg, m) {
  const left = Math.max(0, m.qty - rHave(cfg, m));
  if (!m.from.length) return `<p class="rq-none">${esc(m.note || 'Não cai de monstro no Midgard.')}</p>`;
  return m.from.slice(0, 2).map((f, i) => {
    const ch = adjChance(f.chance), kills = left && ch ? Math.ceil(left / (ch / 100)) : 0;
    const maps = (f.maps || []).slice().sort((a, b) => b[1] - a[1]);
    const where = maps.length ? `<span class="rq-map" title="${esc(maps.map(([mp, c]) => mapName(mp) + ' (' + mp + ') ×' + c).join(' · '))}">${esc(mapName(maps[0][0]))} <code>${esc(maps[0][0])}</code> ×${maps[0][1]}${maps.length > 1 ? ` <i>+${maps.length - 1}</i>` : ''}</span>`
      : `<span class="rq-map">${f.kind === 'mvp' ? 'MVP' : f.kind === 'mini' ? 'miniboss' : 'sem mapa fixo'}</span>`;
    return `<div class="rq-src${i ? ' alt' : ''}">
      ${f.id ? `<button class="rq-mob" type="button" data-open="${f.id}" title="Ver ${esc(f.name)}">${mobImg(f.id)}</button>` : '<span class="rq-mob"></span>'}
      <b class="rq-who">${esc(f.name)}</b>${f.el ? elChip(f.el, f.elv) : ''}<span class="rq-ch">${fmtPct(ch)}</span>${where}
      ${i === 0 && left ? `<span class="rq-kills">≈ ${fmtN(kills)} kill${kills > 1 ? 's' : ''}</span>` : ''}</div>`;
  }).join('');
}
function relMat(cfg, m) {
  const h = rHave(cfg, m), ok = h >= m.qty, pct = Math.min(1, h / m.qty);
  return `<li class="rq-mat${ok ? ' ok' : ''}">
    <button class="rq-ico" type="button" ${m.id ? `data-item="${m.id}"` : ''} data-item-name="${esc(m.name)}" title="Ver ${esc(m.name)}">${m.id ? itemImg(m.id) : ''}</button>
    <div class="rq-mbody">
      <div class="rq-mtop"><button class="rq-mname" type="button" ${m.id ? `data-item="${m.id}"` : ''} data-item-name="${esc(m.name)}">${esc(m.name)}</button>
        <label class="rq-count"><input type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${h || ''}" data-rhave="${esc(m.id || m.name)}" aria-label="Quanto você tem de ${esc(m.name)}"><span>/ ${fmtN(m.qty)}</span>${ok ? '<b class="rq-ok" aria-label="completo">✓</b>' : ''}</label></div>
      <span class="rq-mbar" aria-hidden="true"><i style="width:${(pct * 100).toFixed(1)}%"></i></span>
      ${relSource(cfg, m)}
    </div></li>`;
}
function relCard(cfg, r) {
  const p = relProgress(cfg, r), doing = !!cfg.doing[r.id], ready = p.done === p.total;
  const dyes = r.mats.filter(isDye), mats = r.mats.filter(m => !isDye(m));
  const aloot = r.mats.filter(m => m.id && m.from.length);
  const pos = r.pos.split(/\s+e\s+/).join(' + ');
  const dyeHtml = dyes.length ? `<div class="rq-dyes"><span class="rq-dyes-h">Tinturas</span>
      ${dyes.map(m => { const h = rHave(cfg, m), ok = h >= m.qty; return `<label class="rq-dye${ok ? ' ok' : ''}" title="${esc(m.name)}">${m.id ? itemImg(m.id) : ''}<span>${esc(m.name.replace(/^Tintura\s+/i, ''))}</span>
        <input type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${h || ''}" data-rhave="${esc(m.id || m.name)}" aria-label="Quanto você tem de ${esc(m.name)}"><em>/ ${m.qty}</em></label>`; }).join('')}
      <small>Não cai de monstro: compra de jogador.</small></div>` : '';
  return `<article class="rq-card${doing ? ' doing' : ''}${ready ? ' ready' : ''}" id="rel-${r.id}">
    <header class="rq-head">
      <button class="rq-art" type="button" data-item="${r.id}" title="Ver o item"><img src="img/relic/${r.id}.png" alt="" loading="lazy" onerror="this.onerror=null;this.src='img/items/${r.id}.png';this.classList.add('ico')"></button>
      <div class="rq-title">
        <p class="rq-eyebrow">${esc(pos)} · ${esc(relClasses(r))}${r.minLv ? ` · Nv ${r.minLv}+` : ''}</p>
        <h3>${esc(r.fullName)}</h3>
        <ul class="rq-fx">${relFx(r.effect).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>
      <div class="rq-side">
        <span class="rq-zeny"><b>${zz(r.zeny)}</b><small>de taxa</small></span>
        <button class="rq-star" type="button" data-rdoing="${r.id}" aria-pressed="${doing}">${doing ? '★ Fazendo' : '☆ Fazer'}</button>
      </div>
    </header>
    <div class="rq-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p.pct * 100)}" aria-label="Materiais juntados">
      <span class="rq-pbar"><i style="width:${(p.pct * 100).toFixed(1)}%"></i></span>
      <span class="rq-ptxt">${ready ? 'Tudo pronto: leve ao Artesão' : `<b>${p.done}</b> de ${p.total} materiais · ${Math.round(p.pct * 100)}%`}</span>
    </div>
    <ul class="rq-mats">${mats.map(m => relMat(cfg, m)).join('')}</ul>
    ${dyeHtml}
    ${aloot.length ? `<footer class="rq-foot"><button class="btn ghost small" type="button" data-copy="${esc(aloot.map(m => '@alootid +' + m.id).join('\n'))}">Copiar alootid dos materiais (${aloot.length})</button></footer>` : ''}
  </article>`;
}
function renderReliq() {
  const el = $('#reliqMain');
  if (!RELIQ) {
    el.innerHTML = '<p class="section-note">Carregando as receitas…</p>';
    loadReliq().then(() => { if (RELIQ) renderReliq(); else el.innerHTML = '<p class="section-note">Não achei as receitas. Rode “Atualizar agora” em Ajustes.</p>'; });
    return;
  }
  const cfg = rcfg();
  const q = cfg.q.trim().toLowerCase();
  // palavra curta (INT, SOR, HP) casa só palavra inteira, pra "int" não achar "pintinho"
  const hit = (txt, t) => t.length <= 3 ? new RegExp('(^|[^\\p{L}])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'iu').test(txt) : txt.toLowerCase().includes(t);
  let list = RELIQ.list.filter(r => cfg.pos === 'all' || r.pos.toLowerCase().includes(cfg.pos.toLowerCase()));
  if (cfg.only) list = list.filter(r => cfg.doing[r.id]);
  if (q) list = list.filter(r => {
    const txt = [r.fullName, r.pos, r.effect, ...r.mats.flatMap(m => [m.name, ...m.from.map(f => f.name)])].join(' ');
    return q.split(/\s+/).every(t => hit(txt, t));
  });
  if (cfg.sort === 'zeny') list = list.slice().sort((a, b) => a.zeny - b.zeny);
  else if (cfg.sort === 'prog') list = list.slice().sort((a, b) => relProgress(cfg, b).pct - relProgress(cfg, a).pct);
  if (cfg.sort !== 'prog') list = list.slice().sort((a, b) => !!cfg.doing[b.id] - !!cfg.doing[a.id]);
  const doingList = RELIQ.list.filter(r => cfg.doing[r.id]);
  const forge = doingList.length ? `<section class="rq-forge" aria-label="Relíquias que você está fazendo">
      <div class="rq-forge-h"><b>Na forja</b><span>${doingList.length} relíquia${doingList.length > 1 ? 's' : ''} · ${zz(doingList.reduce((a, r) => a + r.zeny, 0))} de taxa no total</span></div>
      <div class="rq-forge-list">${doingList.map(r => { const p = relProgress(cfg, r); return `<a class="rq-pill${p.done === p.total ? ' ready' : ''}" href="#rel-${r.id}">${itemImg(r.id)}<span>${esc(r.name)}</span><b>${Math.round(p.pct * 100)}%</b><i style="--p:${(p.pct * 100).toFixed(1)}%"></i></a>`; }).join('')}</div>
    </section>` : '';
  el.innerHTML = `<header class="rq-top">
      <div><p class="rq-kicker">Artesão de Relíquias · Prontera 188, 216</p><h2>Relíquias</h2>
        <p class="rq-lede">${RELIQ.list.length} receitas de visual com efeito. Junte os materiais, pague a taxa e o Artesão faz quantas vezes você quiser.</p></div>
    </header>
    ${forge}
    <div class="rq-tools">
      <div class="seg" role="tablist" aria-label="Posição">${REL_POS.map(([k, v]) => `<button role="tab" type="button" data-rpos="${k}" aria-selected="${cfg.pos === k}">${v}</button>`).join('')}</div>
      <label class="rq-search"><span class="sr">Buscar relíquia</span><input type="search" data-rq value="${esc(cfg.q)}" placeholder="Efeito, nome, material ou monstro: INT, crítico, Ectoplasma"></label>
      <label class="select"><span>Ordem</span><select data-rsort>
        <option value="npc"${cfg.sort === 'npc' ? ' selected' : ''}>Do NPC</option>
        <option value="zeny"${cfg.sort === 'zeny' ? ' selected' : ''}>Mais barato</option>
        <option value="prog"${cfg.sort === 'prog' ? ' selected' : ''}>Mais perto de terminar</option></select></label>
      <label class="check"><input type="checkbox" data-ronly${cfg.only ? ' checked' : ''}> Só as que estou fazendo</label>
    </div>
    <p class="rq-hint">Digite quanto você tem de cada material: conta pra todas as receitas que pedem o mesmo item. Chances e kills já contam seus bônus de drop.</p>
    <div class="rq-grid">${list.map(r => relCard(cfg, r)).join('') || '<p class="section-note">Nenhuma relíquia com esse filtro.</p>'}</div>
    <p class="fine">Fonte: wiki do Midgard, Sistemas do servidor (atualizada em ${new Date(RELIQ.updated).toLocaleDateString('pt-BR')}). O botão “Atualizar agora” em Ajustes baixa as receitas de novo.</p>`;
}
function bindReliq() {
  document.addEventListener('click', e => {
    if (!e.target.closest('#reliqMain')) return;
    const pill = e.target.closest('.rq-pill');
    if (pill) { e.preventDefault(); const t = document.getElementById(pill.getAttribute('href').slice(1));
      if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
    const p = e.target.closest('[data-rpos]'); if (p) { rset({ pos: p.dataset.rpos }); return renderReliq(); }
    const d = e.target.closest('[data-rdoing]');
    if (d) { const doing = { ...rcfg().doing }; if (doing[d.dataset.rdoing]) delete doing[d.dataset.rdoing]; else doing[d.dataset.rdoing] = true; rset({ doing }); return renderReliq(); }
  });
  document.addEventListener('change', e => {
    if (!e.target.closest('#reliqMain')) return;
    const k = e.target.dataset.rhave;
    if (k != null) { const have = { ...rcfg().have }, v = Math.max(0, Math.round(+e.target.value || 0)); if (v) have[k] = v; else delete have[k]; rset({ have }); return renderReliq(); }
    if (e.target.matches('[data-rsort]')) { rset({ sort: e.target.value }); return renderReliq(); }
    if (e.target.matches('[data-ronly]')) { rset({ only: e.target.checked }); return renderReliq(); }
  });
  let qt = null;
  document.addEventListener('input', e => {
    if (!e.target.matches('[data-rq]')) return;
    clearTimeout(qt);
    qt = setTimeout(() => { rset({ q: e.target.value }); const pos = e.target.selectionStart; renderReliq();
      const inp = $('[data-rq]'); if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); } }, 250);
  });
}

// ---------------- popup de item ----------------
function dropCtx(id) { // de onde o item cai, pelos nossos dados
  const out = [];
  for (const m of DATA.mobs) {
    for (const d of m.drops) if (d.id === id) out.push({ m, chance: d.chance, prize: false });
    for (const d of m.prizes) if (d.id === id) out.push({ m, chance: d.chance, prize: true });
  }
  return out;
}
function fxHtml(script) {
  const L = FX.lines(script);
  if (!L.length) return '<p class="muted">Sem efeito especial. É material, item de troca ou de quest.</p>';
  const groups = [];
  for (const l of L) {
    const g = groups[groups.length - 1];
    if (g && g.cond === l.cond) g.items.push(l); else groups.push({ cond: l.cond, items: [l] });
  }
  const li = l => `<li>${l.t ? esc(l.t) : `<code>${esc(l.raw)}</code>`}</li>`;
  return groups.map(g => g.cond
    ? `<div class="fx-cond"><span>${esc(g.cond)}</span><ul class="fx">${g.items.map(li).join('')}</ul></div>`
    : `<ul class="fx">${g.items.map(li).join('')}</ul>`).join('');
}
function openItem(id, fallbackName) {
  id = +id;
  const it = ITEMS[id] || null;
  const ctx = dropCtx(id);
  const anyDrop = ctx.length ? [...ctx[0].m.drops, ...ctx[0].m.prizes].find(d => d.id === id) : null;
  const name = it ? it.name : (anyDrop ? anyDrop.name : fallbackName || '#' + id);
  const kind = it ? it.kind : (anyDrop ? anyDrop.type : '');
  const loc = it ? it.loc : (anyDrop ? anyDrop.loc : '');
  const isCard = kind === 'Carta', isEquip = kind === 'Arma' || kind === 'Armadura';
  const icon = `img/items/${id}.png`;
  const art = isCard
    ? `<div class="it-art is-card"><img src="img/cards/${id}.png" alt="Arte da ${esc(name)}" onerror="this.parentNode.className='it-art is-icon';this.src='${icon}'"></div>`
    : isEquip
      ? `<div class="it-art is-equip"><img src="img/collection/${id}.png" alt="" onerror="this.parentNode.className='it-art is-icon';this.src='${icon}'"></div>`
      : `<div class="it-art is-icon"><img src="${icon}" alt="" onerror="this.style.visibility='hidden'"></div>`;

  const where = locText(loc, kind);
  const sub = it && it.sub ? (SUB_PT[it.sub] || it.sub) : '';
  const eyebrow = [kind || 'Item', sub, where && kind !== 'Arma' ? (isCard ? 'vai em ' + where : where) : ''].filter(Boolean).join(' · ');
  const classes = it ? it.classes : String(anyDrop && anyDrop.classes || '').split(',').map(x => x.trim()).filter(Boolean);
  const chips = [
    it && it.refinable ? '<span class="chip">Refinável</span>' : '',
    it && it.slots ? `<span class="chip">${it.slots} slot${it.slots > 1 ? 's' : ''}</span>` : '',
  ].join('');

  const stats = it ? [
    it.atk ? ['Ataque', it.atk] : null, it.def ? ['Defesa', it.def] : null, it.wlv ? ['Nível da arma', it.wlv] : null,
    it.minLv ? ['Nível mínimo', it.minLv] : null, it.range ? ['Alcance', it.range] : null, it.weight ? ['Peso', String(it.weight).replace('.', ',')] : null,
  ].filter(Boolean) : [];

  const script = it ? it.script : (anyDrop && anyDrop.script ? anyDrop.script.split(/(?<=;)\s*/) : []);

  // quem dropa: lista do site (todos os monstros) ou, sem ela, os nossos MVPs/minis
  const mult = dropMult();
  let rows;
  if (it && it.droppedBy.length) {
    rows = it.droppedBy.map(x => {
      const m = DATA.mobs.find(mm => mm.name === x.name && mm.level === x.lv) || [...ALL_BY_ID.values()].find(mm => mm.name === x.name && mm.level === x.lv);
      return { name: x.name, lv: x.lv, tag: x.tag, chance: x.chance, id: m ? m.id : null, prize: false };
    });
    for (const c of ctx) if (c.prize) rows.push({ name: c.m.name, lv: c.m.level, tag: c.m.kind === 'mvp' ? 'MVP' : 'Miniboss', chance: c.chance, id: c.m.id, prize: true });
  } else {
    rows = ctx.map(c => ({ name: c.m.name, lv: c.m.level, tag: c.m.kind === 'mvp' ? 'MVP' : 'Miniboss', chance: c.chance, id: c.m.id, prize: c.prize }));
  }
  rows.sort((a, b) => b.chance - a.chance);
  const shopHtml = it && it.shop ? `<div class="it-shop"><b>Batalha Campal</b><span>Troca no <b>${esc(it.shop.npc)}</b> (${esc(it.shop.where)}) por <b>${fmtN(it.shop.price)} Emblemas de ${esc(it.shop.emblem)}</b>.</span><small>Sai sem Bônus Aleatório.${it.shop.emblem === 'Bravura ou Valor' ? ' Você escolhe pagar com Bravura ou com Valor, sem misturar.' : ''}</small></div>` : '';
  const dropHtml = rows.length ? `<table class="drops it-drops"><tbody>${rows.slice(0, 40).map(r => {
    const adj = r.prize ? r.chance : Math.min(100, r.chance * mult);
    const tag = r.prize ? '<span class="mtag prize">prêmio MVP</span>' : r.tag ? `<span class="mtag ${r.tag === 'MVP' ? 'mvp' : 'mini'}">${r.tag}</span>` : '';
    const nm = `${r.id ? `<img class="mob-ico" src="img/mobs/${r.id}.gif" alt="" loading="lazy">` : '<span class="mob-ico"></span>'}<span>${esc(r.name)} ${tag}<small>Nível ${r.lv}</small></span>`;
    return `<tr ${r.id ? `data-open-mob="${r.id}" class="clickable" tabindex="0"` : ''}><td><span class="nm">${nm}</span></td>
      <td class="ch">${adj !== r.chance ? `<span class="base">${fmtPct(r.chance)}</span><span class="up">${fmtPct(adj)}</span>` : fmtPct(adj)}</td></tr>`;
  }).join('')}</tbody></table>` : it && it.shop ? '' : '<p class="muted">Nenhum monstro da lista dropa esse item.</p>';

  const clsHtml = classes.length ? `<p class="it-classes">${classes.map(c => esc(CLASS_PT[c] || c)).join(' · ')}</p>` : '';

  $('#itemBody').innerHTML = `
    <div class="it-grid">
      ${art}
      <div class="it-info">
        <div class="d-eyebrow">${esc(eyebrow)} · #${id}</div>
        <h2 class="it-name" id="itName">${esc(name)}</h2>
        ${chips ? `<div class="it-chips">${chips}</div>` : ''}
        ${stats.length ? `<div class="it-stats">${stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}
        ${id ? `<div class="it-aloot"><button class="aloot" type="button" data-copy="@alootid +${id}" title="Copiar @alootid +${id}" aria-label="Copiar @alootid +${id}"><img src="img/items/909.png" alt=""></button><code>@alootid +${id}</code><span class="ok" aria-hidden="true">copiado</span></div>` : ''}
        <h3 class="h3">Efeito no Midgard</h3>
        ${fxHtml(script)}
        ${script.length ? `<details class="it-raw"><summary>Ver o script que roda no servidor</summary><pre>${esc(script.join('\n'))}</pre></details>` : ''}
        ${clsHtml ? `<h3 class="h3">Quem pode usar</h3>${clsHtml}` : ''}
      </div>
    </div>
    ${petUse(+id)}
    ${shopHtml ? `<h3 class="h3">Como conseguir</h3>${shopHtml}` : ''}
    ${dropHtml ? `<h3 class="h3">Quem dropa ${mult !== 1 ? `<span class="pill">×${mult.toFixed(2).replace('.', ',')} com bônus</span>` : ''}</h3>
    ${dropHtml}` : ''}`;
  const dlg = $('#itemDlg');
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

function petUse(id) {
  if (!id) return '';
  const uses = [];
  for (const x of PETS) {
    if (x.lure && x.lure.id === id) uses.push([x, 'isca pra capturar']);
    if (x.food && x.food.id === id) uses.push([x, 'comida']);
    if (x.acc && x.acc.id === id) uses.push([x, 'acessório']);
    for (const e of x.evolve) { const r = e.recipe.find(r => r.id === id); if (r) uses.push([x, `${fmtN(r.qty)}× pra evoluir em ${e.to}`]); }
  }
  if (!uses.length) return '';
  return `<h3 class="h3">Usado em pets</h3><div class="pet-uses">${uses.map(([x, w]) => `<button type="button" data-pet="${esc(x.name)}">
    <img src="img/sprites/${x.mob}.webp" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><span><b>${esc(x.name)}</b><small>${esc(w)}</small></span></button>`).join('')}</div>`;
}

// ---------------- drawers ----------------
function openDrawer(sel) { $$('.drawer').forEach(d => d.setAttribute('aria-hidden', d.matches(sel) ? 'false' : 'true')); }
function closeDrawers() { $$('.drawer').forEach(d => d.setAttribute('aria-hidden', 'true')); ui.openId = null; }

// ---------------- registrar morte ----------------
// Sem mapa escolhido: o que já nasceu (lápide viva ou em janela); senão o de renascimento mais curto.
function defaultKillMap(m) {
  const up = timers().filter(t => t.m.id === m.id && (t.state === 'alive' || t.state === 'window')).sort((a, b) => a.start - b.start)[0];
  if (up) return up.map;
  return m.maps.map(x => x.map).sort((a, b) => respawnFor(m, a).min - respawnFor(m, b).min)[0];
}
function openKill(id, map) {
  const m = BY_ID.get(+id);
  if (!map) map = defaultKillMap(m);
  ui.killFor = m.id; ui.killAgo = 0;
  $('#killMob').innerHTML = `<img class="sprite" src="img/mobs/${m.id}.gif" alt=""><b>${esc(m.name)}</b>`;
  $('#killMap').innerHTML = m.maps.map(x => `<option value="${esc(x.map)}" ${x.map === map ? 'selected' : ''}>${esc(mapName(x.map))} · ${esc(x.map)}</option>`).join('');
  $('#killMapWrap').hidden = m.maps.length < 2;
  $('#killForm').who.value = 'eu';
  $('#playerWrap').hidden = true;
  $('#killPlayer').value = ''; $('#killNote').value = '';
  const now = new Date(); ui.killOpenAt = now.getTime(); $('#killTime').value = pad(now.getHours()) + ':' + pad(now.getMinutes());
  const players = [...new Set(S.kills.filter(k => k.player).map(k => k.player))];
  $('#players').innerHTML = players.map(p => `<option value="${esc(p)}">`).join('');
  $$('.quick button').forEach(b => b.classList.toggle('on', b.dataset.ago === '0'));
  updateKillWhen();
  $('#killDlg').showModal();
}
function killTimestamp() {
  const v = $('#killTime').value;
  if (!v) return Date.now();
  const [h, mi] = v.split(':').map(Number);
  const o = new Date(ui.killOpenAt || 0); // hora não mexida = o instante em que abriu, com segundos
  if (ui.killOpenAt && o.getHours() === h && o.getMinutes() === mi) return ui.killOpenAt;
  const d = new Date(); d.setHours(h, mi, 0, 0);
  if (d.getTime() > Date.now() + 60000) d.setDate(d.getDate() - 1); // hora "no futuro" = ontem
  return d.getTime();
}
function updateKillWhen() {
  const m = BY_ID.get(ui.killFor); if (!m) return;
  const at = killTimestamp(), r = respawnFor(m, $('#killMap').value);
  $('#killWhen').textContent = `Morte ${dayLabel(at)} às ${hhmm(at)}. Renasce entre ${hhmm(at + r.min * 6e4)} e ${hhmm(at + r.max * 6e4)}.`;
}
// Hora exata do nascimento: aviso do servidor (1 min) ou o espelho da loja de cash (X min)
function openExact(killId) {
  const k = S.kills.find(x => x.id === killId); if (!k) return;
  const m = BY_ID.get(k.mobId);
  ui.exactFor = killId;
  $('#exactMob').innerHTML = `<img class="sprite" src="img/mobs/${m.id}.gif" alt=""><b>${esc(m.name)}</b><small>${esc(mapName(k.map))}</small>`;
  $('#exactMin').value = k.spawnAt && k.spawnAt > Date.now() ? Math.max(0, Math.round((k.spawnAt - Date.now()) / 6e4)) : 1;
  updateExactWhen();
  $('#exactDlg').showModal();
  $('#exactMin').select();
}
function updateExactWhen() {
  const k = S.kills.find(x => x.id === ui.exactFor); if (!k) return;
  const at = Date.now() + (+$('#exactMin').value || 0) * 6e4;
  $('#exactWhen').textContent = `Nasce às ${hhmm(at)}, ${Math.round((at - k.at) / 6e4)} min depois da morte (${hhmm(k.at)}). Esse tempo fica anotado como medido no Midgard.`;
}
function saveExact() {
  const k = S.kills.find(x => x.id === ui.exactFor); if (!k) return;
  k.spawnAt = Date.now() + (+$('#exactMin').value || 0) * 6e4;
  save(); refresh();
  toast(`Anotado: ${BY_ID.get(k.mobId).name} nasce às ${hhmm(k.spawnAt)}, ${Math.round((k.spawnAt - k.at) / 6e4)} min depois da morte.`);
}
function saveKill() {
  const f = $('#killForm');
  const k = { id: uid(), mobId: ui.killFor, map: $('#killMap').value, at: killTimestamp(), by: f.who.value,
    player: f.who.value === 'outro' ? $('#killPlayer').value.trim() : '', note: $('#killNote').value.trim() };
  S.kills.push(k);
  save(); refresh();
  toast(`${BY_ID.get(k.mobId).name} registrado. Aviso às ${hhmm(k.at + respawnFor(BY_ID.get(k.mobId), k.map).min * 6e4 - S.settings.lead * 6e4)}.`);
}

// ---------------- avisos ----------------
let audioCtx = null;
function chime() {
  if (!S.settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime;
    [[659.25, 0], [880, .18], [1318.5, .36]].forEach(([f, d]) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.22, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + d + 1.1);
      o.connect(g).connect(audioCtx.destination); o.start(t0 + d); o.stop(t0 + d + 1.2);
    });
  } catch (_) {}
}
function notify(title, body, id) {
  if (!TRAY || document.visibilityState === 'visible') chime(); // escondido perto do relógio, quem toca é o Windows
  toast(title + ' · ' + body);
  if (!TRAY && 'Notification' in window && Notification.permission === 'granted') {
    const n = new Notification(title, { body, icon: `img/mobs/${id}.gif`, tag: title, requireInteraction: true });
    n.onclick = () => { window.focus(); openDetail(id); n.close(); };
  }
  flashTitle(title);
}
let flashT = null;
function flashTitle(msg) {
  clearInterval(flashT); let on = false; const base = 'Vigília de MVP · Midgard';
  flashT = setInterval(() => { document.title = (on = !on) ? '⚔ ' + msg : base; }, 900);
  const stop = () => { clearInterval(flashT); document.title = base; window.removeEventListener('focus', stop); };
  window.addEventListener('focus', stop);
}
// Os avisos são decididos pelo servidor (funcionam com a janela fechada). A página só mostra os novos.
let evSeq = null, TRAY = false;
async function pollEvents() {
  try {
    const r = await (await fetch('/api/events?after=' + (evSeq || 0), { cache: 'no-store' })).json();
    const was = TRAY; TRAY = !!r.tray;
    if (was !== TRAY) updateNotifyBtn();
    if (evSeq === null) { evSeq = r.seq; return; } // ao abrir, não repete o que já avisou
    for (const e of r.events) {
      if (e.kind === 'data') { await reloadData(); if (!e.quiet) toast(e.title + ' · ' + e.body); continue; } // atualização automática: sem som
      notify(e.title, e.body, e.mobId);
    }
    evSeq = r.seq;
  } catch (_) {}
}
function unlockAudio() {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (_) {}
}
function updateNotifyBtn() {
  const b = $('#btnNotify');
  if (TRAY) { b.textContent = 'Avisos no Windows'; b.classList.add('on'); return; }
  if (!('Notification' in window)) { b.textContent = 'Avisos só na tela'; return; }
  const p = Notification.permission;
  b.textContent = p === 'granted' ? 'Avisos ativos' : p === 'denied' ? 'Avisos bloqueados' : 'Ativar avisos';
  b.classList.toggle('on', p === 'granted');
}

// ---------------- bônus / ajustes ----------------
function renderBonus() {
  const st = S.settings, mult = dropMult();
  $('#bonusPill').textContent = mult !== 1 ? '×' + mult.toFixed(2).replace('.', ',') : '';
  const ex = [.2, .01].map(p => `<p>${fmtPct(p)} vira <b>${fmtPct(Math.min(100, p * mult))}</b> · ~${fmtN(killsFor(Math.min(100, p * mult)))} mortes · ${fmtPct(chanceIn(Math.min(100, p * mult), 100))} em 100 mortes</p>`).join('');
  $('#dropCalc').innerHTML = `<div class="big">×${mult.toFixed(2).replace('.', ',')}</div>
    <p>Chance de drop multiplicada (teto de 100%).</p>${ex}
    <p class="fine">Carta de monstro comum 0,20% · carta de miniboss e de MVP 0,01% (taxas atuais do Midgard).</p>`;
  const em = MR_RATE[+st.mrLevel] / 40 * (1 + (+st.manual) / 100);
  $('#expCalc').innerHTML = `<div class="big">${MR_RATE[+st.mrLevel] * (1 + (+st.manual) / 100)}x</div>
    <p>EXP efetiva (${MR_RATE[+st.mrLevel]}x do Mega Reborn${+st.manual ? ` × manual +${st.manual}%` : ''}${st.rotdRace ? ` · +${st.rotdPct}% em ${st.rotdRace}` : ''}).</p>
    <p>Um Orc Herói (58.630 de EXP na tabela 40x) daria <b>${fmtN(Math.round(58630 * em * (st.rotdRace === 'Humanoide' ? 1 + st.rotdPct / 100 : 1)))}</b>.</p>`;
}
function bindBonus() {
  const st = S.settings;
  $$('input[name=gum]').forEach(r => { r.checked = +r.value === +st.gum; r.onchange = () => { st.gum = +r.value; changed(); }; });
  $$('input[name=manual]').forEach(r => { r.checked = +r.value === +st.manual; r.onchange = () => { st.manual = +r.value; changed(); }; });
  $('#mr4').checked = !!st.mr4; $('#mr4').onchange = e => { st.mr4 = e.target.checked; changed(); };
  $('#dropExtra').value = st.dropExtra; $('#dropExtra').oninput = e => { st.dropExtra = +e.target.value || 0; changed(); };
  $('#mrLevel').value = st.mrLevel; $('#mrLevel').onchange = e => { st.mrLevel = +e.target.value; changed(); };
  const races = [...new Set(DATA.mobs.map(m => race(m.race)))].sort();
  $('#rotdRace').innerHTML = '<option value="">nenhuma</option>' + races.map(r => `<option>${esc(r)}</option>`).join('');
  $('#rotdRace').value = st.rotdRace; $('#rotdRace').onchange = e => { st.rotdRace = e.target.value; changed(); };
  $('#rotdPct').value = st.rotdPct; $('#rotdPct').oninput = e => { st.rotdPct = +e.target.value || 0; changed(); };
  function changed() { save(); renderBonus(); if (ui.openId) openDetail(ui.openId); }
  renderBonus();
}
function bindSettings() {
  const st = S.settings;
  $('#lead').value = st.lead; $('#lead').oninput = e => { st.lead = Math.max(0, +e.target.value || 0); save(); };
  $('#soundOn').checked = st.sound; $('#soundOn').onchange = e => { st.sound = e.target.checked; save(); };
  $('#toolsForm').innerHTML = ELEMS.map(e => `<label><span>${elChip(e)}</span><input data-tool="${e}" value="${esc(st.tools[e] || '')}" placeholder="não tenho"></label>`).join('');
  $$('[data-tool]').forEach(i => i.oninput = () => { st.tools[i.dataset.tool] = i.value.trim(); save(); renderGrid(); });
}

// ---------------- janela e relógio (ícone da bandeja) ----------------
async function loadDesktop() {
  try {
    const d = await (await fetch('/api/desktop', { cache: 'no-store' })).json();
    $$('#deskForm [name="dclose"]').forEach(i => { i.checked = i.value === d.close; });
    $$('#deskForm [name="dmin"]').forEach(i => { i.checked = i.value === d.minimize; });
    $('#dauto').checked = !!d.autostart;
    $('#dupd').checked = d.autoupdate !== false;
    $('#deskNote').textContent = d.tray
      ? 'O ícone da Vigília está perto do relógio. Clique nele pra abrir; botão direito tem estas mesmas opções.'
      : 'O ícone perto do relógio não está ligado. Abra pelo atalho "Vigília de MVP" da área de trabalho pra ele aparecer.';
  } catch (_) {}
}
function bindDesktop() {
  $('#deskForm').addEventListener('change', async () => {
    const o = { close: ($('#deskForm [name="dclose"]:checked') || {}).value || 'tray', minimize: ($('#deskForm [name="dmin"]:checked') || {}).value || 'tray', autostart: $('#dauto').checked };
    try { await fetch('/api/desktop', { method: 'PUT', body: JSON.stringify(o) }); toast('Salvo.'); } catch (_) { toast('Não consegui salvar.'); }
  });
  $('#dupd').addEventListener('change', async e => {
    const on = e.target.checked;
    try { await fetch('/api/desktop', { method: 'PUT', body: JSON.stringify({ autoupdate: on }) }); toast(on ? 'Vai atualizar sozinho uma vez por dia.' : 'Atualização automática desligada.'); }
    catch (_) { toast('Não consegui salvar.'); }
  });
}

// ---------------- dados do Midgard ----------------
const fmtDate = iso => { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' às ' + hhmm(d.getTime()); };
function renderDataSync(fresh) {
  if (!META) { $('#dsWhen').textContent = 'Ainda sem data de atualização.'; return; }
  $('#dsWhen').innerHTML = `Dados de <b>${fmtDate(META.updated)}</b> · ${META.source === 'site' ? 'direto do site do Midgard' : 'da wiki salva'} · ${META.counts.mvp} MVPs, ${META.counts.mini} minibosses`;
  const site = (META.history || []).filter(x => x.source === 'site');
  const last = site[0], lastWith = site.find(x => x.changes.length);
  const block = (h, open) => `<details class="ds-log" ${open ? 'open' : ''}><summary>O que mudou em ${fmtDate(h.at)} · ${h.changes.length} mudança${h.changes.length > 1 ? 's' : ''}</summary>
    <ul>${h.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>`;
  $('#dsChanges').innerHTML = !last ? ''
    : (!last.changes.length ? `<p class="fine">Nada mudou no servidor desde a atualização anterior (${fmtDate(last.at)}).</p>` : '')
      + (lastWith ? block(lastWith, fresh && lastWith === last) : '');
}
const STEP_RANGE = { lista: [0, 3], monstros: [3, 35], itens: [35, 85], montando: [85, 87], pets: [87, 89], precos: [89, 94], reliquias: [94, 95], imagens: [95, 100], fim: [100, 100] };
let updPoll = null;
async function startUpdate() {
  const btn = $('#btnUpdate');
  let st;
  try { st = await (await fetch('/api/update', { method: 'POST' })).json(); }
  catch (_) { return toast('O servidor do programa não respondeu. Feche e abra pelo atalho de novo.'); }
  if (!st || st.running === undefined) return toast('Feche e abra o programa pelo atalho pra liberar a atualização.');
  btn.disabled = true; btn.textContent = 'Atualizando…';
  $('#dsProgress').hidden = false;
  const t0 = Date.now();
  clearInterval(updPoll);
  updPoll = setInterval(async () => {
    try { st = await (await fetch('/api/update')).json(); } catch (_) { return; }
    const [a, b] = STEP_RANGE[st.step] || [0, 3];
    const pct = a + (b - a) * (st.total ? st.done / st.total : 0);
    $('#dsBar').style.width = pct + '%';
    $('#dsMsg').textContent = st.error ? st.error : st.step === 'fim' ? st.summary : `${st.msg}${st.total > 1 ? ` · ${st.done}/${st.total}` : ''}`;
    if (!st.running && Date.now() - t0 > 800) {
      clearInterval(updPoll);
      btn.disabled = false; btn.textContent = 'Atualizar agora';
      if (st.error) { $('#dsMsg').classList.add('err'); return toast('A atualização falhou. Os dados antigos continuam valendo.'); }
      $('#dsMsg').classList.remove('err');
      await reloadData();
      toast('Dados do Midgard atualizados. ' + st.summary);
    }
  }, 700);
}
async function reloadData() {
  const [r, ri, rm] = await Promise.all([fetch('data/mobs.json'), fetch('data/items.json'), fetch('data/meta.json')]);
  try { MAPN = await (await fetch('data/mapnames.json')).json(); } catch (_) {}
  try { PETS = (await (await fetch('data/pets.json')).json()).pets || []; } catch (_) {}
  DATA = await r.json(); ITEMS = await ri.json(); META = await rm.json();
  BY_ID = new Map(); DATA.mobs.forEach(m => BY_ID.set(m.id, m));
  window.ITEMS = ITEMS;
  try { const all = await (await fetch('data/allmobs.json')).json(); ALL_BY_ID = new Map(all.map(m => [m.id, m])); } catch (_) {}
  SIDX = null; DBC = null;
  reliqReady = null; farmReady = null;
  loadNews();
  renderDataSync(true); refresh();
}

// ---------------- novidades do servidor ----------------
let NEWS = null;
const newsKey = x => x.date + '|' + x.title + '|' + x.items.length;
async function loadNews() {
  try { NEWS = await (await fetch('data/novidades.json', { cache: 'no-store' })).json(); } catch (_) { NEWS = null; }
  const seen = localStorage.getItem('newsSeen'), list = (NEWS && NEWS.list) || [];
  const i = list.findIndex(x => newsKey(x) === seen);
  $('#newsPill').textContent = !list.length || i === 0 ? '' : i < 0 ? 'novo' : i;
}
function renderNews() {
  const list = (NEWS && NEWS.list) || [];
  const day = d => { const [y, m, n] = d.split('-'); return n + '/' + m + '/' + y; };
  $('#newsList').innerHTML = list.map(x => `<h3 class="h3">${esc(day(x.date))}</h3><p class="news-t">${esc(x.title)}</p><ul class="news">${
    x.items.map(([k, t]) => `<li><b>${esc(k)}</b><span>${esc(t)}</span></li>`).join('')}</ul>`).join('')
    || '<p class="fhint">As notas do servidor aparecem aqui depois da próxima atualização dos dados.</p>';
  if (list.length) localStorage.setItem('newsSeen', newsKey(list[0]));
  $('#newsPill').textContent = '';
}

// ---------------- histórico ----------------
function renderHistory() {
  const q = $('#hq').value.trim().toLowerCase();
  const list = S.kills.slice().sort((a, b) => b.at - a.at).filter(k => {
    if (!q) return true;
    const m = BY_ID.get(k.mobId);
    return [m && m.name, k.map, k.player, k.note].join(' ').toLowerCase().includes(q);
  });
  const mine = S.kills.filter(k => k.by === 'eu');
  const top = {}; mine.forEach(k => { top[k.mobId] = (top[k.mobId] || 0) + 1; });
  const fav = Object.entries(top).sort((a, b) => b[1] - a[1])[0];
  const rivals = {}; S.kills.filter(k => k.by === 'outro' && k.player).forEach(k => { rivals[k.player] = (rivals[k.player] || 0) + 1; });
  const rival = Object.entries(rivals).sort((a, b) => b[1] - a[1])[0];
  const today = mine.filter(k => dayLabel(k.at) === 'hoje').length;
  $('#historyStats').innerHTML = `
    <div class="stat"><span>Suas mortes</span><b>${mine.length}</b></div>
    <div class="stat"><span>Hoje</span><b>${today}</b></div>
    <div class="stat"><span>Mais caçado</span><b style="font-size:14px">${fav ? esc(BY_ID.get(+fav[0]).name) + ' ×' + fav[1] : '—'}</b></div>
    <div class="stat"><span>Rival</span><b style="font-size:14px">${rival ? esc(rival[0]) + ' ×' + rival[1] : '—'}</b></div>`;
  $('#historyList').innerHTML = list.length ? `<div class="klist">${list.slice(0, 300).map(killItem).join('')}</div>` : '<p class="muted">Nenhum registro.</p>';
}
function exportBackup() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `vigilia-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------- geral ----------------
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 4200); }
function refresh() {
  renderTombs(); renderGrid();
  if (ui.openId && $('#detail').getAttribute('aria-hidden') === 'false') openDetail(ui.openId);
  if ($('#history').getAttribute('aria-hidden') === 'false') renderHistory();
}
function tick() {
  const d = new Date();
  $('#clock').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  renderTombs();
}

function bind() {
  document.addEventListener('click', e => {
    const more = e.target.closest('[data-more]');
    if (more) { ui.more[more.dataset.more] = true; return more.dataset.more.startsWith('db:') ? renderDb() : renderResults(); }
    const pt = e.target.closest('[data-pet]');
    if (pt) return goPet(pt.dataset.pet);
    const dbc = e.target.closest('[data-dbcat]');
    if (dbc) { ui.db.cat = dbc.dataset.dbcat; ui.more = {}; ui.db.pq = ''; renderDb(); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
    const vw = e.target.closest('[data-view]');
    if (vw) { ui.view = vw.dataset.view; if (ui.q) { ui.q = ''; $('#q').value = ''; } showView(); renderGrid(); return; }
    const it = e.target.closest('[data-item],[data-item-name],[data-open-mob],[data-close-item],[data-edit-resp],[data-reset-resp]');
    if (it) {
      if (it.dataset.closeItem !== undefined) return $('#itemDlg').close();
      if (it.dataset.openMob) { $('#itemDlg').close(); return openDetail(it.dataset.openMob); }
      if (it.dataset.editResp !== undefined) { ui.editResp = ui.editResp === it.dataset.editResp ? null : it.dataset.editResp; return openDetail(ui.openId); }
      if (it.dataset.resetResp !== undefined) { delete S.resp[ui.openId + '|' + it.dataset.resetResp]; save(); renderTombs(); return openDetail(ui.openId); }
      if (it.dataset.item || it.dataset.itemName) return openItem(it.dataset.item || 0, it.dataset.itemName);
    }
    const t = e.target.closest('[data-announce],[data-kill],[data-clear],[data-open],[data-fav],[data-delkill],[data-close]');
    if (!t) { if (e.target.classList.contains('drawer')) closeDrawers(); return; }
    if (t.dataset.close !== undefined) return closeDrawers();
    if (t.dataset.announce) {
      e.stopPropagation();
      return openExact(t.dataset.announce);
    }
    if (t.dataset.kill) { e.stopPropagation(); return openKill(t.dataset.kill, t.dataset.map); }
    if (t.dataset.clear) { e.stopPropagation(); S.cleared[t.dataset.clear] = Date.now(); save(); refresh(); return toast('Lápide limpa.'); }
    if (t.dataset.fav) {
      const id = +t.dataset.fav, i = S.favs.indexOf(id);
      i >= 0 ? S.favs.splice(i, 1) : S.favs.push(id); save(); refresh(); return;
    }
    if (t.dataset.delkill) {
      S.kills = S.kills.filter(k => k.id !== t.dataset.delkill); save(); refresh(); return toast('Registro apagado.');
    }
    if (t.dataset.open) { ui.editResp = null; return openDetail(t.dataset.open); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDrawers();
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('#q').focus(); }
    if (e.key === 'Enter' && e.target.classList.contains('tomb')) openDetail(e.target.dataset.open);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.clickable')) { e.preventDefault(); e.target.click(); }
  });
  document.addEventListener('input', e => { if (e.target.matches('[data-petq]')) filterPets(e.target.value); });
  document.addEventListener('change', e => {
    const k = e.target.dataset.dbf;
    if (!k) return;
    ui.db[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    ui.more = {}; renderDb();
  });
  document.addEventListener('input', e => {
    const mi = e.target.dataset.respMin, ma = e.target.dataset.respMax;
    if (mi === undefined && ma === undefined) return;
    const m = BY_ID.get(ui.openId), map = mi ?? ma, key = m.id + '|' + map;
    const cur = respawnFor(m, map);
    S.resp[key] = { min: mi !== undefined ? Math.max(0, +e.target.value || 0) : cur.min, max: ma !== undefined ? Math.max(0, +e.target.value || 0) : cur.max };
    if (S.resp[key].max < S.resp[key].min) S.resp[key].max = S.resp[key].min;
    save(); renderTombs();
  });

  $('#q').addEventListener('input', e => onSearch(e.target.value));
  $$('#kindSeg button').forEach(b => b.onclick = () => {
    ui.kind = b.dataset.k; $$('#kindSeg button').forEach(x => x.setAttribute('aria-selected', x === b)); renderGrid();
  });
  $('#weak').innerHTML = '<option value="">qualquer</option>' + ELEMS.map(e => `<option>${e}</option>`).join('');
  $('#weak').onchange = e => { ui.weak = e.target.value; renderGrid(); };
  $('#sort').onchange = e => { ui.sort = e.target.value; renderGrid(); };

  $('#btnBonus').onclick = () => openDrawer('#bonus');
  $('#btnNews').onclick = () => { renderNews(); openDrawer('#news'); };
  loadNews();
  $('#btnHistory').onclick = () => { renderHistory(); openDrawer('#history'); };
  $('#btnSettings').onclick = () => { loadDesktop(); openDrawer('#settings'); };
  $('#btnNotify').onclick = async () => {
    if (TRAY) return toast('Os avisos chegam pelo ícone perto do relógio, mesmo com a janela fechada.');
    if (!('Notification' in window)) return toast('Este navegador não mostra notificações. Os avisos aparecem na tela e com som.');
    if (Notification.permission === 'default') await Notification.requestPermission();
    updateNotifyBtn();
    toast(Notification.permission === 'granted' ? 'Avisos ativos. Deixe esta janela aberta (pode minimizar).' : 'Avisos bloqueados. Libere nas permissões do navegador.');
  };
  $('#btnTest').onclick = () => notify('Teste: Orc Herói pode ter nascido!', 'Arredores de Geffen (14) (gef_fild14) · é assim que o aviso aparece', 1087);
  $('#hq').oninput = renderHistory;
  $('#btnExport').onclick = exportBackup;
  $('#fileImport').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const st = JSON.parse(await f.text());
      if (!Array.isArray(st.kills)) throw 0;
      S = { ...S, ...st, settings: { ...S.settings, ...(st.settings || {}) } };
      save(); bindBonus(); bindSettings(); refresh(); toast('Backup importado.');
    } catch (_) { toast('Esse arquivo não é um backup da Vigília.'); }
    e.target.value = '';
  };

  // diálogo
  $('#killForm').addEventListener('change', e => {
    if (e.target.name === 'who') $('#playerWrap').hidden = e.target.value !== 'outro';
    updateKillWhen();
  });
  $('#killTime').addEventListener('input', () => { $$('.quick button').forEach(b => b.classList.remove('on')); updateKillWhen(); });
  $$('.quick button').forEach(b => b.onclick = () => {
    const d = new Date(Date.now() - (+b.dataset.ago) * 6e4);
    $('#killTime').value = pad(d.getHours()) + ':' + pad(d.getMinutes());
    $$('.quick button').forEach(x => x.classList.toggle('on', x === b)); updateKillWhen();
  });
  $('#itemDlg').addEventListener('click', e => { if (e.target === $('#itemDlg')) $('#itemDlg').close(); });
  $('#btnUpdate').onclick = startUpdate;
  $('#killDlg').addEventListener('close', () => { if ($('#killDlg').returnValue === 'ok') saveKill(); });
  $('#exactDlg').addEventListener('close', () => { if ($('#exactDlg').returnValue === 'ok') saveExact(); });
  $('#exactMin').addEventListener('input', updateExactWhen);
  $('#exactMin').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#exactDlg').close('ok'); } });
  $('#exactForm').addEventListener('click', e => { const b = e.target.closest('[data-in]'); if (b) { $('#exactMin').value = b.dataset.in; updateExactWhen(); } });
}

async function init() {
  const [r, ri, rm] = await Promise.all([fetch('data/mobs.json'), fetch('data/items.json'), fetch('data/meta.json')]);
  try { MAPN = await (await fetch('data/mapnames.json')).json(); } catch (_) {}
  try { PETS = (await (await fetch('data/pets.json')).json()).pets || []; } catch (_) {}
  DATA = await r.json();
  DATA.mobs.forEach(m => BY_ID.set(m.id, m));
  try { ITEMS = await ri.json(); } catch (_) { ITEMS = {}; }
  try { META = await rm.json(); } catch (_) { META = null; }
  window.ITEMS = ITEMS;
  window.MOBNAME = id => (BY_ID.get(id) || ALL_BY_ID.get(id) || {}).name;
  // o resto da database (monstros comuns) carrega em segundo plano, pra busca geral
  allReady = fetch('data/allmobs.json').then(x => x.json()).then(list => { list.forEach(m => ALL_BY_ID.set(m.id, m)); SIDX = null; DBC = null; if (ui.view === 'db') renderDb(); }).catch(() => {});
  await load();
  bind(); bindFarm(); bindReliq(); bindBonus(); bindSettings(); bindDesktop(); updateNotifyBtn();
  pollEvents(); setInterval(pollEvents, 4000);
  renderDataSync();
  const setTop = () => document.documentElement.style.setProperty('--topH', $('.top').offsetHeight + 'px');
  setTop(); window.addEventListener('resize', setTop);
  if (META && Date.now() - new Date(META.updated).getTime() > 7 * 864e5)
    setTimeout(() => toast('Os dados do Midgard têm mais de 7 dias. Atualize em Ajustes.'), 2500);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, unlockAudio, { once: true }));
  refresh(); tick();
  setInterval(tick, 1000);
  setInterval(renderGrid, 30000);
}
init();
})();
