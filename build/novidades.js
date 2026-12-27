// Lê as notas de atualização do Midgard (comunidade/atualizacoes) e grava public/data/novidades.json
// Uso: node build/novidades.js     (o atualizar.js também chama)
const fs = require('fs');
const path = require('path');

const URL = 'https://midgardeternal.com.br/comunidade/atualizacoes';
const OUT = path.resolve(__dirname, '../public/data/novidades.json');
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) VigiliaDeMVP/1.0' };
const text = h => h.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,;:)])/g, '$1').trim();

function parse(html) {
  return html.split('<article').slice(1).map(a => {
    a = a.slice(0, a.indexOf('</article>'));
    const date = (a.match(/<time[^>]*datetime="([\d-]+)/i) || [])[1] || '';
    const title = text((a.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) || [])[1] || '');
    const items = [...a.matchAll(/<li[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>([\s\S]*?)<\/li>/g)].map(m => [text(m[1]), text(m[2])]).filter(x => x[1]);
    return { date, title, items };
  }).filter(x => x.date && x.items.length);
}

async function updateNovidades() {
  const r = await fetch(URL, { headers: UA });
  if (!r.ok) throw new Error('a página de atualizações respondeu ' + r.status);
  const list = parse(await r.text());
  if (!list.length) throw new Error('a página de atualizações mudou de formato');
  // guarda também as notas antigas que o site tirar da página
  let old = [];
  try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')).list; } catch (_) { /* primeira vez */ }
  const last = list.reduce((m, x) => (x.date < m ? x.date : m), list[0].date);
  const all = [...list, ...old.filter(x => x.date < last)].slice(0, 80);
  fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), source: URL, list: all }));
  return { count: list.length };
}

module.exports = { updateNovidades };
if (require.main === module) updateNovidades().then(r => console.log('ok', r.count)).catch(e => { console.error(e.message); process.exit(1); });
