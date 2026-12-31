import { readFileSync } from 'node:fs';
import { latest, read, isPrivate } from './cms.js';

const seed = JSON.parse(readFileSync(new URL('../seed.json', import.meta.url), 'utf8'));
const SL = ['leak', 'roof', 'tank', 'pool', 'poolfix', 'epoxy', 'repair', 'bills'];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => String(s).trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

async function load() {
  try {
    const b = await latest();
    if (b) return { ...seed, ...JSON.parse(isPrivate(b.url) ? String(await read(b.pathname)) : await (await fetch(b.url)).text()) };
  } catch (e) { console.error(e); }
  return seed;
}

export default async function handler(req, res) {
  const d = await load(), { t, i } = req.query, base = 'https://' + req.headers.host;
  const paths = [...d.sv.map(s => '/service/' + slug(s[0])), ...d.bl.map(b => '/blog/' + slug(b[0]))];
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate');
  if (t === 'map') {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ['/', ...paths].map(p => `<url><loc>${base}${encodeURI(p)}</loc></url>`).join('') + '</urlset>');
  }
  let title, desc, body, img;
  if (t === 'bl') {
    const b = d.bl.find(x => slug(x[0]) === i);
    if (b) { title = b[0]; desc = b[1]; img = d.im[b[3]]; body = b[5].map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join(''); }
  } else {
    const n = d.sv.findIndex(x => slug(x[0]) === i), x = d.sd[SL[n]];
    if (x) {
      title = d.sv[n][0]; desc = x.d || d.sv[n][1]; img = d.im[x.im?.[0]];
      body = `<ul>${(x.l || []).map(v => `<li>${esc(v)}</li>`).join('')}</ul>` + (d.sa[SL[n]] || []).map(([q, ...a]) => `<h2>${esc(q)}</h2>${a.map(p => `<p>${esc(p)}</p>`).join('')}`).join('');
    }
  }
  if (!title) return res.status(404).send('Not found');
  const url = base + encodeURI(`/${t === 'bl' ? 'blog' : 'service'}/${i}`);
  const src = img ? new URL(img, base + '/').href : '';
  const full = `${title} في ${d.city} | تاج العز`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}">${src ? `<meta property="og:image" content="${esc(src)}">` : ''}
<style>body{margin:0;font-family:Tahoma,sans-serif;line-height:1.9;color:#0f2a3d}main,nav{max-width:760px;margin:auto;padding:16px}img{max-width:100%;border-radius:10px}a{color:#0a6ea3}.btn{display:inline-block;background:#0a6ea3;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none}</style></head>
<body><nav><a href="/">تاج العز — الرئيسية</a></nav><main><h1>${esc(title)}</h1>${src ? `<img src="${esc(src)}" alt="${esc(title)}">` : ''}<p>${esc(desc)}</p>${body}
<p><a class="btn" href="https://wa.me/${esc(d.phone)}">اطلب عرض سعر على واتساب</a></p>
<h2>خدمات ومقالات أخرى</h2><ul>${paths.map(p => `<li><a href="${encodeURI(p)}">${esc(p.split('/').pop().replace(/-/g, ' '))}</a></li>`).join('')}</ul></main></body></html>`);
}
