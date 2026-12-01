// Sends a web push to every subscribed admin device when a new order arrives.
const webpush = require('web-push');
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SERVICE_KEY, OID = process.env.ORDER_ID;
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY };
const get = async p => { const r = await fetch(URL_ + '/rest/v1/' + p, { headers: H }); if (!r.ok) throw new Error('read failed ' + r.status); return r.json(); };
(async () => {
  await new Promise(r => setTimeout(r, 8000)); // let the order items finish saving so the total is final
  const [cfg] = await get('push_config?id=eq.1&select=vapid_public,vapid_private');
  const subs = await get('push_subs?select=endpoint,p256dh,auth');
  const o = (await get('orders?id=eq.' + encodeURIComponent(OID) + '&select=buyer_name,total,payment_method'))[0] || {};
  if (!cfg || !subs.length) { console.log('no subscribers'); return; }
  webpush.setVapidDetails('mailto:noreply@example.com', cfg.vapid_public, cfg.vapid_private);
  const body = JSON.stringify({ title: 'Vexora: طلب جديد 🔔', body: `${o.buyer_name || 'عميل'} - ${o.total != null ? Number(o.total) + ' ج.م' : ''} - ${o.payment_method === 'cod' ? 'دفع عند الاستلام' : 'دفع أونلاين'}` });
  let ok = 0, gone = 0;
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 3600, urgency: 'high' }); ok++; }
    catch (e) {
      console.log('send failed', e.statusCode);
      if (e.statusCode === 404 || e.statusCode === 410) { gone++; await fetch(URL_ + '/rest/v1/push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint), { method: 'DELETE', headers: H }); }
    }
  }
  console.log('sent', ok, 'removed', gone);
})().catch(e => { console.error(e.message); process.exit(1); });
