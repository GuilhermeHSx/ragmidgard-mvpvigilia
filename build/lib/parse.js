// Lê as páginas da database do Midgard (texto) e devolve objetos.
// Aceita o formato da wiki salva (dados/midgard-wiki/database) e o do atualizador (build/cache).
const ELEMS = ['Neutro', 'Água', 'Terra', 'Fogo', 'Vento', 'Veneno', 'Sagrado', 'Sombrio', 'Fantasma', 'Morto-Vivo'];
const TYPES = 'Diversos|Curativo|Consumível|Armadura|Arma|Carta|Munição|Equipamento de Pet|Ovo de Pet|Cash';
const num = s => +(String(s || '0').replace(/\./g, '').replace(',', '.')) || 0;
const untip = s => s.replace(/\[dica: ([^\]:—]*)[^\]]*\]/g, '$1');
const normName = s => s.replace(/\s*\[\s*(\d)\s*\]/, ' [$1]').replace(/\s+/g, ' ').trim();

function splitEntries(text) { return text.split(/\n(?==+ #\d)/); }

// ---------- item ----------
function parseItem(entry) {
  const L = entry.split('\n').map(l => l.trim());
  const m = (L[0] || '').match(/#(\d+)/);
  if (!m || !L[1]) return null;
  const head = (L[2] || '').split('·').map(x => x.trim());
  const typeLine = L[3] || '';
  const kind = (typeLine.match(new RegExp('^(' + TYPES + ')')) || [])[1] || typeLine.split(' ')[0] || '';
  const after = k => { const i = L.indexOf(k); return i < 0 ? '' : L[i + 1]; };
  const kv = k => { const l = L.find(x => x.startsWith(k + ' :') || x.startsWith(k + ':')); return l ? l.split(':').slice(1).join(':').trim() : ''; };

  const ei = L.indexOf('Efeito neste servidor');
  const script = [];
  if (ei >= 0) for (let j = ei + 1; j < L.length && !/^(O script|Dropado por|Como aparece|Classes:|Peso:)/.test(L[j]); j++) script.push(L[j]);

  const droppedBy = [];
  const di = L.findIndex(l => /^Dropado por/.test(l));
  if (di >= 0) for (let j = di + 1; j < L.length && !/^(Como aparece|Peso:)/.test(L[j]); j++) {
    const x = L[j].match(/^(.*?)\s*(\[dica: MVP\]|Miniboss)?\s*Nv (\d+) ([\d.]+)%$/);
    if (x) droppedBy.push({ name: x[1].trim(), tag: x[2] ? (x[2].includes('MVP') ? 'MVP' : 'Miniboss') : '', lv: +x[3], chance: +x[4] });
  }
  const cls = (L.find(l => /^Classes:/.test(l)) || '').replace(/^Classes:\s*/, '');
  const slotsName = (L[1].match(/\[\s*(\d)\s*\]/) || [])[1];
  return {
    id: +m[1], name: normName(L[1]), aegis: head[1] || '', loc: head.length > 2 ? head[head.length - 1] : '',
    kind, sub: typeLine.replace(kind, '').replace('Refinável', '').trim(), refinable: /Refinável/.test(typeLine),
    weight: parseFloat(after('Peso')) || 0, buy: after('Compra'),
    atk: +after('Ataque') || 0, def: +after('Defesa') || 0, slots: +(after('Slots') || slotsName || 0),
    minLv: +(after('Nível mínimo') || kv('Nível Mínimo') || 0), wlv: +(kv('Nível da Arma') || 0), range: +(kv('Alcance') || 0),
    script, classes: cls ? cls.split(',').map(s => s.trim()).filter(Boolean) : [], droppedBy,
  };
}

// ---------- monstro ----------
function parseMob(entry) {
  const L = entry.split('\n').map(l => l.trim());
  const idm = (L[0] || '').match(/#(\d+)/);
  if (!idm) return null;
  const tagLine = untip(L[4] || '');
  const kind = /\bMVP\b/.test(tagLine) ? 'mvp' : /^Miniboss/.test(tagLine) ? 'mini' : null;
  const maps = [...entry.matchAll(/^(\S+) ?× ?(\d+)$/gm)].map(x => ({ map: x[1], count: +x[2] }));
  const g = k => { const q = L.indexOf(k); return q < 0 ? '' : L[q + 1]; };
  const rest = tagLine.replace(/^(MVP|Miniboss)\s*/, '').trim();
  const em = rest.match(new RegExp('^(' + ELEMS.join('|') + ') (\\d)\\s+(.*)\\s+(Pequeno|Médio|Grande)$'));

  const elemDmg = {};
  const ri = L.indexOf('Dano que recebe por elemento');
  if (ri >= 0) for (let j = ri + 2; j < Math.min(L.length, ri + 14); j++) {
    const x = untip(L[j]).match(new RegExp('(?:^|\\s)(' + ELEMS.join('|') + ') (-?\\d+) ?%$'));
    if (x) elemDmg[x[1]] = +x[2];
  }

  const drops = [], prizes = [];
  const di = L.findIndex(l => /^Drops \(/.test(l));
  const pi = L.indexOf('Prêmio de MVP');
  const stop = /^(Prêmio de MVP|Onde encontrar|Como aparece)/;
  const line = l => {
    const c = l.replace(/\s*\[dica:.*$/, '').trim();
    const x = c.match(new RegExp('^(.*?)(?: (' + TYPES + '))? ([\\d.]+)%(?: \\d slots)?$'));
    return x ? { name: normName(x[1]), type: x[2] || '', chance: +x[3] } : null;
  };
  if (di >= 0) for (let j = di + 2; j < L.length && !stop.test(L[j]); j++) { const d = line(L[j]); if (d) drops.push(d); }
  if (pi >= 0) for (let j = pi + 2; j < L.length && !/^(Onde encontrar|Como aparece)/.test(L[j]); j++) { const d = line(L[j]); if (d) prizes.push(d); }

  return {
    id: +idm[1], name: L[2], aegis: (L[3].split('·')[1] || '').trim(), kind,
    element: em ? em[1] : '', elementLv: em ? +em[2] : 0, race: em ? em[3] : rest, size: em ? em[4] : '',
    level: num(g('Nível')), hp: num(g('HP')), atk: num(g('Ataque')), def: num(g('Defesa')),
    exp: num(g('EXP base')), jexp: num(g('EXP classe')),
    elemDmg, drops, prizes, maps,
  };
}

module.exports = { ELEMS, splitEntries, parseItem, parseMob, normName };
