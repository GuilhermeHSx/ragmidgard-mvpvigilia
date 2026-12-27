// Lê os nomes dos mapas em português do cliente do Midgard (System/mapInfo_true.lub, Lua 5.1 compilado)
// e grava public/data/mapnames.json  { "ra_fild02": { name: "Desfiladeiro de Oz", sub: "..." }, ... }
// Só leitura: não mexe em nada do jogo.
// Uso: node build/mapnames.js ["C:/caminho/MidgardEternal"]
const fs = require('fs');
const path = require('path');

const GAME = process.argv[2] || path.join(process.env.USERPROFILE || '', 'Documents', 'MidgardEternal');
const SRC = [path.join(GAME, 'System', 'mapInfo_true.lub'), path.join(GAME, 'System', 'mapInfo.lub')].find(f => fs.existsSync(f));
const OUT = path.join(__dirname, '..', 'public', 'data', 'mapnames.json');

function parseLua51(buf) {
  let p = 0;
  if (buf.readUInt32BE(0) !== 0x1b4c7561 || buf[4] !== 0x51) throw new Error('não é Lua 5.1 compilado');
  const le = buf[6] === 1, sInt = buf[7], sSize = buf[8], sNum = buf[10];
  p = 12;
  const int = () => { const v = sInt === 8 ? Number(le ? buf.readBigInt64LE(p) : buf.readBigInt64BE(p)) : (le ? buf.readInt32LE(p) : buf.readInt32BE(p)); p += sInt; return v; };
  const size = () => { const v = sSize === 8 ? Number(le ? buf.readBigUInt64LE(p) : buf.readBigUInt64BE(p)) : (le ? buf.readUInt32LE(p) : buf.readUInt32BE(p)); p += sSize; return v; };
  const str = () => { const n = size(); if (!n) return null; const s = buf.toString('latin1', p, p + n - 1); p += n; return s; };
  function fn() {
    str(); int(); int(); p += 4; // source, linhas, nups/params/vararg/stack
    const nc = int(), code = [];
    for (let i = 0; i < nc; i++) { code.push(le ? buf.readUInt32LE(p) : buf.readUInt32BE(p)); p += 4; }
    const nk = int(), K = [];
    for (let i = 0; i < nk; i++) {
      const t = buf[p++];
      if (t === 0) K.push(null);
      else if (t === 1) K.push(!!buf[p++]);
      else if (t === 3) { K.push(sNum === 8 ? (le ? buf.readDoubleLE(p) : buf.readDoubleBE(p)) : (le ? buf.readFloatLE(p) : buf.readFloatBE(p))); p += sNum; }
      else if (t === 4) K.push(str());
      else throw new Error('constante desconhecida ' + t);
    }
    const np = int(), protos = [];
    for (let i = 0; i < np; i++) protos.push(fn());
    const nl = int(); p += nl * sInt;
    const nv = int(); for (let i = 0; i < nv; i++) { str(); int(); int(); }
    const nu = int(); for (let i = 0; i < nu; i++) str();
    return { code, K, protos };
  }
  return fn();
}

// Executa só o que importa pra montar tabelas: NEWTABLE / LOADK / LOADBOOL / MOVE / SETTABLE / SETGLOBAL
function run(f, G = {}) {
  const R = [];
  const RK = x => (x & 256 ? f.K[x & 255] : R[x]);
  for (const ins of f.code) {
    const op = ins & 63, A = (ins >>> 6) & 255, C = (ins >>> 14) & 511, B = (ins >>> 23) & 511, Bx = ins >>> 14;
    if (op === 10) R[A] = {};
    else if (op === 1) R[A] = f.K[Bx];
    else if (op === 2) R[A] = !!B;
    else if (op === 0) R[A] = R[B];
    else if (op === 9) { if (R[A] && typeof R[A] === 'object') R[A][RK(B)] = RK(C); }
    else if (op === 7) G[f.K[Bx]] = R[A];
  }
  return G;
}

if (!SRC) { console.error('Não achei System/mapInfo_true.lub em ' + GAME); process.exit(1); }
const G = run(parseLua51(fs.readFileSync(SRC)));
const tbl = Object.values(G).find(v => v && typeof v === 'object' && Object.keys(v).some(k => /\.rsw$/.test(k)));
if (!tbl) { console.error('Tabela de mapas não encontrada'); process.exit(1); }
const out = {};
const fix = s => (s == null ? '' : Buffer.from(s, 'latin1').toString('utf8').includes('\ufffd') ? s : Buffer.from(s, 'latin1').toString('utf8'));
for (const [k, v] of Object.entries(tbl)) {
  if (!v || typeof v !== 'object') continue;
  const sign = v.signName || {};
  const name = fix(v.displayName || sign.mainTitle || '').trim();
  const sub = fix(sign.subTitle || '').trim();
  if (name) out[k.replace(/\.rsw$/, '')] = sub && sub !== name ? { name, sub } : { name };
}
// Campos sem entrada no cliente (ex.: gef_fild14): deduz pelo padrão dos vizinhos ("Arredores de Geffen (2)" → "(14)")
const tpl = {};
for (const [k, v] of Object.entries(out)) {
  const a = k.match(/^(.+?)(\d+)$/), b = (v.sub || v.name).match(/^(.*) \((\d+)\)$/);
  if (a && b && +a[2] === +b[2]) tpl[a[1]] = b[1];
}
out.__tpl = tpl;
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`${Object.keys(out).length} mapas → ${path.relative(process.cwd(), OUT)}`);
