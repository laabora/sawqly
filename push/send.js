// Sends a web push to every subscribed admin device when a new order arrives.
const webpush = require('web-push');
const URL_ = process.env.SUPABASE_URL, ANON = process.env.SUPABASE_ANON, TOK = process.env.PUSH_TOKEN, OID = process.env.ORDER_ID;
const H = { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' };
const rpc = async (fn, args) => { const r = await fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(args) }); if (!r.ok) throw new Error(fn + ' failed ' + r.status); return r.json().catch(() => null); };
(async () => {
  await new Promise(r => setTimeout(r, 8000)); // let the order items finish saving so the total is final
  const d = await rpc('push_data', { p_token: TOK, p_order: OID });
  const subs = d.subs || [], o = d.order || {};
  if (!subs.length) { console.log('no subscribers'); return; }
  webpush.setVapidDetails('mailto:noreply@example.com', d.vapid_public, d.vapid_private);
  const body = JSON.stringify({ title: 'Vexora: طلب جديد 🔔', body: `${o.buyer_name || 'عميل'} - ${o.total != null ? Number(o.total) + ' ج.م' : ''} - ${o.payment_method === 'cod' ? 'دفع عند الاستلام' : 'دفع أونلاين'}` });
  let ok = 0, gone = 0;
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 3600, urgency: 'high' }); ok++; }
    catch (e) {
      console.log('send failed', e.statusCode);
      if (e.statusCode === 404 || e.statusCode === 410) { gone++; await rpc('push_drop', { p_token: TOK, p_endpoint: s.endpoint }); }
    }
  }
  console.log('sent', ok, 'removed', gone);
})().catch(e => { console.error(e.message); process.exit(1); });
