import { put, list } from '@vercel/blob';

const USER = process.env.ADMIN_USER || 'abdo';
const PASS = process.env.ADMIN_PASS || 'abdo';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

async function latest() {
  let all = [], cursor;
  do { const r = await list({ prefix: 'cms/', cursor }); all.push(...r.blobs); cursor = r.cursor; } while (cursor);
  return all.sort((a, b) => a.pathname.localeCompare(b.pathname)).pop();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    let data = '{}';
    try { const b = await latest(); if (b) data = await (await fetch(b.url)).text(); } catch (e) { console.error(e); }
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
      await put(`cms/${Date.now()}.json`, q.data, { access: 'public', contentType: 'application/json' });
    } else if (q.do === 'upload') {
      const ext = TYPES[q.type];
      if (!ext) return res.status(400).json({ e: 'ارفع صورة JPG أو PNG أو WEBP' });
      const b = await put(`uploads/img.${ext}`, Buffer.from(q.file, 'base64'), { access: 'public', addRandomSuffix: true, contentType: q.type });
      return res.status(200).json({ path: b.url });
    }
    return res.status(200).json({ ok: 1 });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ e: 'تعذر الحفظ. تأكد أنك ربطت Blob بالمشروع ثم أعد النشر' });
  }
}
