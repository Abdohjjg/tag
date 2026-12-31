import { put, list, get } from '@vercel/blob';

const USER = process.env.ADMIN_USER || 'abdo';
const PASS = process.env.ADMIN_PASS || 'abdo';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function latest() {
  let all = [], cursor;
  do { const r = await list({ prefix: 'cms/', cursor }); all.push(...r.blobs); cursor = r.cursor; } while (cursor);
  return all.sort((a, b) => a.pathname.localeCompare(b.pathname)).pop();
}

// Works with both public and private Blob stores
async function save(name, body, opts) {
  try { return await put(name, body, { ...opts, access: 'public' }); }
  catch (first) {
    try { return await put(name, body, { ...opts, access: 'private' }); }
    catch { throw first; }
  }
}
export const isPrivate = url => url.includes('.private.');
export async function read(pathname) {
  const r = await get(pathname, { access: 'private' });
  return r && Buffer.from(await new Response(r.stream).arrayBuffer());
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const img = req.query?.img;
    if (img) {
      if (!/^uploads\/[\w.-]+\.(jpg|png|webp)$/.test(img)) return res.status(404).send('');
      try {
        const file = await read(img);
        if (!file) return res.status(404).send('');
        res.setHeader('Content-Type', 'image/' + img.split('.').pop().replace('jpg', 'jpeg'));
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.status(200).send(file);
      } catch (e) { console.error(e); return res.status(404).send(''); }
    }
    let data = '{}';
    try { const b = await latest(); if (b) data = isPrivate(b.url) ? String(await read(b.pathname)) : await (await fetch(b.url)).text(); } catch (e) { console.error(e); }
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    return res.status(200).send('window.CMS=' + data + ';');
  }
  const q = req.body || {};
  if (req.method !== 'POST' || q.u !== USER || q.p !== PASS) {
    await new Promise(r => setTimeout(r, 1500));
    return res.status(401).json({ e: 'اسم المستخدم أو كلمة السر غير صحيحة' });
  }
  try {
    if (q.do === 'save') {
      JSON.parse(q.data);
      await save(`cms/${Date.now()}.json`, q.data, { contentType: 'application/json' });
    } else if (q.do === 'upload') {
      const ext = TYPES[q.type];
      if (!ext) return res.status(400).json({ e: 'ارفع صورة JPG أو PNG أو WEBP' });
      const b = await save(`uploads/img.${ext}`, Buffer.from(q.file, 'base64'), { addRandomSuffix: true, contentType: q.type });
      return res.status(200).json({ path: isPrivate(b.url) ? '/api/cms?img=' + b.pathname : b.url });
    }
    return res.status(200).json({ ok: 1 });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ e: 'تعذر الحفظ. تأكد أنك ربطت Blob بالمشروع ثم أعد النشر\n\nتفاصيل الخطأ: ' + e.message });
  }
}
