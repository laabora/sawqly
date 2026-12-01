// Generates one static, shareable page per product (with Open Graph meta) and sitemap.xml.
const fs = require('fs'), path = require('path');
const URL_ = process.env.SUPABASE_URL, ANON = process.env.SUPABASE_ANON;
const SITE = 'https://laabora.github.io/sawqly/';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
(async () => {
  const r = await fetch(URL_ + '/rest/v1/products_public?select=id,name,description,effective_price,image_url,category_name,created_at&active=eq.true&order=created_at.desc', { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON } });
  if (!r.ok) throw new Error('read failed ' + r.status);
  const prods = await r.json();
  fs.mkdirSync('p', { recursive: true });
  const keep = new Set();
  for (const p of prods) {
    const id8 = p.id.slice(0, 8), file = `p/${id8}.html`; keep.add(`${id8}.html`);
    const url = SITE + file, store = SITE + '?p=' + id8;
    const desc = (p.description && p.description.trim() ? p.description.trim() : `${p.name} من متجر Vexora. اطلب أونلاين والدفع عند الاستلام أو بالتحويل.`).replace(/\s+/g, ' ').slice(0, 200);
    const title = `${p.name} | Vexora`;
    const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: desc, image: p.image_url || undefined, offers: { '@type': 'Offer', priceCurrency: 'EGP', price: Number(p.effective_price), availability: 'https://schema.org/InStock', url: url } }).replace(/</g, '\\u003c');
    fs.writeFileSync(file, `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="product"><meta property="og:site_name" content="Vexora"><meta property="og:locale" content="ar_EG">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">
${p.image_url ? `<meta property="og:image" content="${esc(p.image_url)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(p.image_url)}">` : '<meta name="twitter:card" content="summary">'}
<meta property="product:price:amount" content="${Number(p.effective_price)}"><meta property="product:price:currency" content="EGP">
<script type="application/ld+json">${ld}</script>
<link rel="icon" href="../assets/favicon-32.png">
<style>body{font-family:system-ui,Tahoma,sans-serif;background:#f6f1fb;margin:0;padding:18px;color:#2a1b3d;text-align:center}.c{max-width:460px;margin:auto;background:#fff;border-radius:18px;padding:18px;box-shadow:0 6px 24px rgba(91,42,158,.12)}img{max-width:100%;border-radius:12px}h1{font-size:1.3rem;color:#2f1060}.p{font-size:1.3rem;font-weight:800;color:#5b2a9e}a.b{display:block;margin-top:14px;background:linear-gradient(90deg,#5b2a9e,#ff8a1f);color:#fff;text-decoration:none;border-radius:12px;padding:12px;font-weight:800}</style></head>
<body><div class="c">${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}">` : ''}<h1>${esc(p.name)}</h1><div class="p">${Number(p.effective_price)} ج.م</div><p>${esc(desc)}</p><a class="b" href="../?p=${id8}">افتح في المتجر واطلب</a></div>
<script>location.replace('../?p=${id8}');</script></body></html>
`);
  }
  for (const f of fs.readdirSync('p')) if (f.endsWith('.html') && !keep.has(f)) fs.unlinkSync(path.join('p', f));
  const urls = [SITE, ...prods.map(p => `${SITE}p/${p.id.slice(0, 8)}.html`)];
  fs.writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log('pages', prods.length);
})().catch(e => { console.error(e.message); process.exit(1); });
