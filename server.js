// Vigília de MVP — servidor local (sem dependências). Uso: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const vm = require('vm');

const PORT = +process.env.VIGILIA_PORT || 7171;
const PUBLIC = path.join(__dirname, 'public');
const STATE = path.join(__dirname, 'state.json');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.gif': 'image/gif', '.png': 'image/png', '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

// ---------- atualizar dados do site do Midgard ----------
let upd = { running: false, step: '', done: 0, total: 0, msg: '', error: '', summary: '', finishedAt: 0 };
function startUpdate(auto = false) {
  upd = { running: true, auto, step: 'lista', done: 0, total: 1, msg: 'Começando', error: '', summary: '', finishedAt: 0 };
  const p = spawn(process.execPath, [path.join(__dirname, 'build', 'atualizar.js')], { cwd: __dirname, windowsHide: true });
  let buf = '', errTail = '';
  p.stdout.on('data', c => {
    buf += c;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const m = buf.slice(0, i).trim().match(/^@@ (\w+)\|(\d+)\|(\d+)\|(.*)$/);
      buf = buf.slice(i + 1);
      if (!m) continue;
      if (m[1] === 'erro') { upd.error = m[4]; continue; }
      Object.assign(upd, { step: m[1], done: +m[2], total: +m[3], msg: m[4] });
      if (m[1] === 'fim') upd.summary = m[4];
    }
  });
  p.stderr.on('data', c => { errTail = (errTail + c).slice(-400); });
  p.on('close', code => {
    upd.running = false; upd.finishedAt = Date.now();
    if (code && !upd.error) upd.error = 'O atualizador parou com erro. ' + errTail.trim().split('\n').pop();
    if (auto && !upd.error) { // avisa o que mudou no servidor (a página recarrega os dados sozinha)
      const h = (readJson(path.join(PUBLIC, 'data', 'meta.json'), {}).history || [])[0];
      const ch = (h && h.changes) || [];
      pushEvent({ kind: 'data', title: ch.length ? `Midgard mudou: ${ch.length} mudança${ch.length > 1 ? 's' : ''}` : 'Dados do Midgard atualizados',
        body: ch.length ? ch.slice(0, 3).join(' · ') + (ch.length > 3 ? ` · e mais ${ch.length - 3} (veja em Ajustes)` : '') : 'Nada mudou no servidor.' , quiet: !ch.length });
    }
  });
}
// ---------- atualização automática: confere a cada 30 min, baixa se os dados têm mais de 24 h ----------
const AUTO_EVERY = 24 * 36e5;
function lastSiteUpdate() {
  const m = readJson(path.join(PUBLIC, 'data', 'meta.json'), null);
  const h = m && (m.history || []).find(x => x.source === 'site');
  return h ? Date.parse(h.at) || 0 : 0;
}
function autoUpdate() {
  const d = { ...DESKTOP_DEFAULT, ...readJson(DESKTOP, {}) };
  if (!d.autoupdate || upd.running) return;
  if (Date.now() - lastSiteUpdate() < AUTO_EVERY) return;
  // falhou há pouco: tenta de novo em 1 h (se o site mudou de layout, só no dia seguinte)
  if (upd.finishedAt && Date.now() - upd.finishedAt < (/layout/.test(upd.error) ? AUTO_EVERY : 36e5)) return;
  startUpdate(true);
}
setTimeout(autoUpdate, 90e3);
setInterval(autoUpdate, 30 * 6e4);
// imagem que ainda não está no PC: baixa da fonte uma vez, guarda e serve
const IMG_SRC = {
  mobs: id => `https://ratemyserver.net/mobs/${id}.gif`,
  items: id => `https://static.divine-pride.net/images/items/item/${id}.png`,
  cards: id => `https://static.divine-pride.net/images/items/cards/${id}.png`,
  collection: id => `https://static.divine-pride.net/images/items/collection/${id}.png`,
};
const imgMiss = new Set();
async function fetchImage(kind, id, file, res) {
  const key = kind + '/' + id;
  try {
    if (imgMiss.has(key)) throw 0;
    const r = await fetch(IMG_SRC[kind](id), { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
    if (!r.ok) throw 0;
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < 100) throw 0;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, b);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] });
    res.end(b);
  } catch (_) {
    imgMiss.add(key);
    res.writeHead(404); res.end('sem imagem');
  }
}
// ---------- avisos (rodam aqui, então chegam mesmo com a janela fechada) ----------
// A página e o ícone perto do relógio leem /api/events; cada aviso sai uma vez só (alerts.json).
const ALERTS = path.join(__dirname, 'alerts.json');
const DESKTOP = path.join(__dirname, 'desktop.json');
const DESKTOP_DEFAULT = { close: 'tray', minimize: 'taskbar', autostart: false, autoupdate: true };
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return d; } };
let AL = readJson(ALERTS, { notified: {}, seq: 0 });
let EVENTS = [];          // últimos avisos (memória)
let trayLast = 0;         // último sinal do ícone da bandeja
let primed = false;
let NEXT = null;      // próximo a nascer (pro texto do ícone)
function pushEvent(e) { EVENTS.push({ id: ++AL.seq, at: Date.now(), ...e }); EVENTS = EVENTS.slice(-50); }
const cache = {};
function cached(file, parse) {
  try {
    const st = fs.statSync(file);
    if (!cache[file] || cache[file].mtime !== st.mtimeMs) cache[file] = { mtime: st.mtimeMs, v: parse(fs.readFileSync(file, 'utf8')) };
    return cache[file].v;
  } catch (_) { return null; }
}
const respawnData = () => cached(path.join(PUBLIC, 'respawn.js'), src => { const w = {}; vm.runInNewContext(src, { window: w }); return w; });
const mobsData = () => cached(path.join(PUBLIC, 'data', 'mobs.json'), JSON.parse);
const mapNames = () => cached(path.join(PUBLIC, 'data', 'mapnames.json'), JSON.parse) || {};
function mapName(code) {
  const N = mapNames(), e = N[code]; if (e) return e.name;
  const a = String(code).match(/^(.+?)(\d+)$/), t = a && N.__tpl && N.__tpl[a[1]];
  return t ? t + ' (' + (+a[2]) + ')' : code;
}
const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function checkAlerts() {
  const S = readJson(STATE, null), D = mobsData(), R = respawnData();
  if (!S || !Array.isArray(S.kills) || !D || !R) return;
  const now = Date.now(), lead = ((S.settings || {}).lead || 0) * 6e4, cleared = S.cleared || {}, own = S.resp || {};
  let changed = false, next = null;
  const mark = k => { if (!AL.notified[k]) { AL.notified[k] = now; changed = true; return true; } return false; };
  const emit = (title, body, mobId) => { EVENTS.push({ id: ++AL.seq, at: now, title, body, mobId }); EVENTS = EVENTS.slice(-50); };
  for (const m of D.mobs) for (const { map } of m.maps) {
    let k = null;
    for (const x of S.kills) if (x.mobId === m.id && x.map === map && (!k || x.at > k.at)) k = x;
    if (!k) continue;
    const key = m.id + '|' + map;
    if (cleared[key] && cleared[key] >= k.at) continue;
    const r = own[key] || R.RESPAWN[key] || R.RESPAWN[String(m.id)] || (m.kind === 'mvp' ? R.RESPAWN_MVP_DEFAULT : R.RESPAWN_MINI_DEFAULT);
    const start = k.spawnAt || k.at + r.min * 6e4, end = k.spawnAt || k.at + r.max * 6e4;
    const where = mapName(map) + ' (' + map + ')';
    if (start > now && (!next || start < next.at)) next = { name: m.name, at: start, exact: !!k.spawnAt };
    if (!primed) { // ao ligar: o que já passou faz mais de 1 min fica como avisado, sem tocar
      if (now > start - lead + 6e4) mark(k.id + ':soon');
      if (now > start + 6e4) mark(k.id + ':open');
      continue;
    }
    if (lead > 0 && now >= start - lead && now < start && mark(k.id + ':soon'))
      emit(`${m.name} nasce em ${Math.ceil((start - now) / 6e4)} min`, `${where} · morto às ${hhmm(k.at)}`, m.id);
    if (now >= start && now < end + 6e4 && mark(k.id + ':open')) {
      mark(k.id + ':soon');
      emit(`${m.name} pode ter nascido!`, start === end ? `${where} · nasceu às ${hhmm(start)}` : `${where} · nasce entre ${hhmm(start)} e ${hhmm(end)}`, m.id);
    }
  }
  primed = true;
  NEXT = next;
  if (changed) {
    const live = new Set(S.kills.map(x => x.id)); // esquece avisos de mortes apagadas
    for (const k of Object.keys(AL.notified)) if (!live.has(k.split(':')[0])) delete AL.notified[k];
    fs.writeFileSync(ALERTS, JSON.stringify(AL));
  }
}
setInterval(() => { try { checkAlerts(); } catch (e) { console.error('avisos:', e.message); } }, 10000);
setTimeout(() => { try { checkAlerts(); } catch (_) {} }, 500);
function readBody(req, cb) {
  let body = '';
  req.on('data', c => { body += c; if (body.length > 5e6) req.destroy(); });
  req.on('end', () => cb(body));
}

const sendJson = (res, o) => { res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);

  if (url === '/api/update') {
    if (req.method === 'POST' && !upd.running) startUpdate();
    return sendJson(res, upd);
  }

  if (url === '/api/events') {
    const q = new URL(req.url, 'http://x').searchParams;
    if (q.get('from') === 'tray') trayLast = Date.now();
    const after = +q.get('after') || 0;
    return sendJson(res, { seq: AL.seq, events: EVENTS.filter(e => e.id > after), tray: Date.now() - trayLast < 15000,
      next: NEXT && { name: NEXT.name, at: NEXT.at, time: hhmm(NEXT.at), exact: NEXT.exact } });
  }
  if (url === '/api/desktop') {
    if (req.method === 'PUT') return readBody(req, body => {
      try { const o = JSON.parse(body); fs.writeFileSync(DESKTOP, JSON.stringify({ ...DESKTOP_DEFAULT, ...readJson(DESKTOP, {}), ...o }, null, 1)); sendJson(res, { ok: true }); }
      catch (_) { res.writeHead(400); res.end('JSON inválido'); }
    });
    return sendJson(res, { ...DESKTOP_DEFAULT, ...readJson(DESKTOP, {}), tray: Date.now() - trayLast < 15000 });
  }
  // desligar: só com o cabeçalho próprio (um site de fora não consegue mandar)
  if (url === '/api/quit' && req.method === 'POST' && req.headers['x-vigilia'] === '1') {
    sendJson(res, { ok: true });
    return setTimeout(() => process.exit(0), 200);
  }

  if (url === '/api/state') {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
      return res.end(fs.existsSync(STATE) ? fs.readFileSync(STATE) : '{}');
    }
    if (req.method === 'PUT') {
      let body = '';
      req.on('data', c => { body += c; if (body.length > 5e6) req.destroy(); });
      req.on('end', () => {
        try {
          JSON.parse(body);
          fs.writeFileSync(STATE + '.tmp', body);
          fs.renameSync(STATE + '.tmp', STATE);
          res.writeHead(204); res.end();
        } catch (e) { res.writeHead(400); res.end('JSON inválido'); }
      });
      return;
    }
    res.writeHead(405); return res.end();
  }

  const file = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(404); return res.end('não encontrado'); }
  if (!fs.existsSync(file)) {
    const rm = url.match(/^\/img\/(mobs|items|cards|collection)\/(\d+)\.(gif|png)$/);
    if (rm) return fetchImage(rm[1], rm[2], file, res);
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('não encontrado');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', ...(url.startsWith('/data/') ? { 'Cache-Control': 'no-store' } : {}) });
  fs.createReadStream(file).pipe(res);
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log('Já está rodando em http://localhost:' + PORT); process.exit(0); }
  throw e;
});
server.listen(PORT, '127.0.0.1', () => console.log('Vigília de MVP em http://localhost:' + PORT));
