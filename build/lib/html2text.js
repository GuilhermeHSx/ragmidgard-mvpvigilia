// Converte uma página da database do Midgard no mesmo formato de texto da wiki salva.
const BLOCK = /^(div|p|h[1-6]|li|ul|ol|tr|table|tbody|thead|section|header|footer|article|main|nav|dl|dt|dd|br|hr|form|details|summary|figure|figcaption|label|aside)$/i;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const dec = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m));

module.exports = function html2text(html) {
  let a = html.lastIndexOf('<main class="mx-auto');
  if (a < 0) a = html.indexOf('<main');
  const b = html.indexOf('</main>', a);
  let h = a >= 0 ? html.slice(a, b > a ? b : undefined) : html;
  h = h.replace(/<(script|style|svg|noscript)[\s\S]*?<\/\1>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  let out = '';
  for (const m of h.matchAll(/<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g)) {
    if (m[3]) { out += dec(m[3]); continue; }
    const tag = m[1], attrs = m[2] || '';
    if (/^img$/i.test(tag)) {
      const t = (attrs.match(/\btitle="([^"]*)"/) || [])[1];
      if (t) out += ` [dica: ${dec(t)}] `;
      continue;
    }
    if (/^(span|a|b|strong|em|i|small|code|button)$/i.test(tag)) {
      const tip = (attrs.match(/\b(?:title|data-tip|aria-label)="([^"]*)"/) || [])[1];
      if (tip && m[0][1] !== '/') out += ` [dica: ${dec(tip)}] `;
      out += m[0][1] === '/' ? '' : ' ';
      continue;
    }
    out += BLOCK.test(tag) ? '\n' : ' ';
  }
  return out.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
};
