// Pets do Midgard: lê https://midgardeternal.com.br/wiki/pets e grava public/data/pets.json
// + baixa os sprites (public/img/sprites/{id}.webp) que faltarem.
// Uso: node build/pets.js   (também roda dentro do atualizar.js)
const fs = require('fs');
const path = require('path');

const URL = 'https://midgardeternal.com.br/wiki/pets';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'data', 'pets.json');
const SPR = path.join(ROOT, 'public', 'img', 'sprites');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };

const ent = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const text = h => ent(h.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const link = h => { const m = h && h.match(/href="\/database\/item\/(\d+)"[^>]*>([\s\S]*?)<\/a>/); return m ? { id: +m[1], name: text(m[2]) } : null; };
const field = (a, label) => { const m = a.match(new RegExp('<span[^>]*>' + label + ':\\s*</span>([\\s\\S]*?)</p>')); return m ? link(m[1]) : null; };

function parse(html) {
  const pets = [];
  for (const chunk of html.split('<article id="pet-').slice(1)) {
    const a = chunk.slice(0, chunk.indexOf('</article>')).replace(/<!-- -->/g, '');
    const aegis = a.slice(0, a.indexOf('"'));
    const name = text((a.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1] || '');
    const mob = +((a.match(/\/sprites\/mobs\/(\d+)\.webp/) || [])[1] || 0);
    const fromM = a.match(/Evolui de\s*<\/span>\s*<button[^>]*>([\s\S]*?)<\/button>/);
    const p = { aegis, name, mob, lure: field(a, 'Isca'), food: field(a, 'Come'), acc: field(a, 'Acessório'),
      from: fromM ? text(fromM[1]) : null, combiner: /Sai do Combinador/.test(a), bonus: {}, evolve: [] };
    p.how = p.from ? 'evolucao' : p.combiner ? 'combinador' : p.lure ? 'isca' : 'outro';
    const note = text(a).match(/Sem bônus[^.<]*/); if (note) p.note = note[0].trim();
    const alta = a.match(/<p[^>]*>Lealdade Alta<\/p>\s*<ul[^>]*>([\s\S]*?)<\/ul>/);
    if (alta) p.bonus.alta = [...alta[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(m => text(m[1])).filter(Boolean);
    for (const m of a.matchAll(/<div[^>]*><p[^>]*>(Normal|Nenhuma|Baixa|Baixíssima)<\/p><p[^>]*>([\s\S]*?)<\/p><\/div>/g))
      p.bonus[m[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] = text(m[2]).split(' · ').filter(Boolean);
    // cada evolução: botão "Evolui para X" seguido da lista da receita
    for (const m of a.matchAll(/<button[^>]*>([\s\S]*?Evolui para[\s\S]*?)<\/button>\s*<ul[^>]*>([\s\S]*?)<\/ul>/g)) {
      const toMob = +((m[1].match(/\/sprites\/mobs\/(\d+)\.webp/) || [])[1] || 0);
      const to = text(m[1]).replace(/^.*?Evolui para\s*/, '');
      const recipe = [...m[2].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(li => {
        const q = text(li[1]).match(/^(\d+)\s*×/);
        return { qty: q ? +q[1] : 1, ...(link(li[1]) || { id: 0, name: text(li[1]).replace(/^\d+\s*×\s*/, '') }) };
      });
      p.evolve.push({ to, mob: toMob, recipe });
    }
    pets.push(p);
  }
  return pets;
}

async function sprites(ids, progress) {
  fs.mkdirSync(SPR, { recursive: true });
  const need = [...ids].filter(id => id && !fs.existsSync(path.join(SPR, id + '.webp')));
  let done = 0, got = 0;
  for (const id of need) {
    try {
      const r = await fetch(`https://midgardeternal.com.br/sprites/mobs/${id}.webp`, { headers: UA });
      if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (b.length > 100) { fs.writeFileSync(path.join(SPR, id + '.webp'), b); got++; } }
    } catch (_) {}
    progress && progress(++done, need.length);
    await new Promise(r => setTimeout(r, 80));
  }
  return got;
}

async function updatePets(progress) {
  const r = await fetch(URL, { headers: UA });
  if (!r.ok) throw new Error('wiki de pets respondeu ' + r.status);
  const pets = parse(await r.text());
  if (pets.length < 50) throw new Error('página de pets mudou: só ' + pets.length + ' pets lidos');
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: URL, pets }));
  const ids = new Set(); pets.forEach(p => { ids.add(p.mob); p.evolve.forEach(e => ids.add(e.mob)); });
  const got = await sprites(ids, progress);
  const changed = old ? pets.filter(p => { const o = old.pets.find(x => x.aegis === p.aegis); return !o || JSON.stringify(o) !== JSON.stringify(p); }).map(p => p.name) : [];
  return { count: pets.length, sprites: got, changed };
}

module.exports = { updatePets, parse };
if (require.main === module) updatePets((i, t) => process.stdout.write(`\rsprites ${i}/${t}`))
  .then(r => console.log(`\n${r.count} pets · ${r.sprites} sprites novos${r.changed.length ? ' · mudaram: ' + r.changed.join(', ') : ''}`))
  .catch(e => { console.error(e.message); process.exit(1); });
