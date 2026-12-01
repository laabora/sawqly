/* Vexora — admin panel */
const $ = s => document.querySelector(s);
const egp = n => (Math.round(n * 100) / 100).toLocaleString('en-EG') + ' ج.م';
const esc = s => (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 2400); }

let me = null, tab = 'orders', lastNewCount = null;
const TABS = [['orders','الطلبات'],['stats','الإحصائيات'],['reports','التقارير'],['inbox','الرسائل'],['campaign','حملات واتساب'],['products','المنتجات'],['cats','الأقسام'],['payments','أرقام التحويل'],['wa','أرقام الواتساب'],['coupons','الكوبونات'],['banners','العروض'],['reviews','التقييمات'],['pages','الصفحات'],['settings','الشحن'],['admins','المشرفون']];

async function showInviteHint() {}
async function notAdminMsg() {
  return 'الإيميل ده مش مدعو كمشرف. اطلب من المشرف الرئيسي إضافة إيميلك أولًا.';
}

async function boot() {
  showInviteHint();
  const { data: { session } } = await sb.auth.getSession();
  if (session) { await enter(session.user); } else { $('#authBox').style.display = ''; }
  sb.auth.onAuthStateChange((e) => { if (e === 'SIGNED_OUT') { if (window._stayAfterSignOut) { window._stayAfterSignOut = false; return; } location.reload(); } });
}

async function enter(user) {
  const { data: adm } = await sb.from('admins').select('id').eq('id', user.id).maybeSingle();
  if (!adm) {
    $('#authErr').style.display = ''; $('#authErr').textContent = await notAdminMsg();
    $('#authBox').style.display = '';
    window._stayAfterSignOut = true;
    await sb.auth.signOut();
    return;
  }
  me = user;
  $('#authBox').style.display = 'none'; $('#app').style.display = '';
  $('#who').textContent = user.email;
  renderTabs(); renderPanel();
  setupPush();
  setInterval(pollOrders, 15000);
}

$('#loginBtn').onclick = async () => {
  const email = $('#aemail').value.trim(), password = $('#apass').value;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { $('#authErr').style.display = ''; $('#authErr').textContent = 'بيانات الدخول غير صحيحة'; return; }
  const { data: { session } } = await sb.auth.getSession();
  if (session) enter(session.user);
};
$('#signupBtn').onclick = async () => {
  const email = $('#aemail').value.trim(), password = $('#apass').value;
  if (!email || password.length < 6) { $('#authErr').style.display = ''; $('#authErr').textContent = 'اكتب إيميل صحيح وكلمة سر 6 أحرف على الأقل'; return; }
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) { $('#authErr').style.display = ''; $('#authErr').textContent = 'تعذر إنشاء الحساب. تأكد أن الإيميل مضاف من المشرف الرئيسي وأن كلمة السر 6 أحرف على الأقل'; return; }
  if (data.session) { enter(data.session.user); }
  else { $('#authErr').style.display = ''; $('#authErr').textContent = 'تم إنشاء الحساب، سجّل دخولك الآن'; }
};
$('#logout').onclick = () => sb.auth.signOut();

async function pollOrders() {
  if (tab === 'orders') return renderPanel(true);
  const { count } = await sb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'new');
  if (count != null) {
    if (lastNewCount !== null && count > lastNewCount) notifyNew(count);
    lastNewCount = count;
    const bdg = $('#ordBdg'); if (bdg) { bdg.style.display = count ? '' : 'none'; bdg.textContent = count; }
  }
}
const VAPID_PUBLIC = 'BEWzLd2s55hS45sVFb2esIJ18Es3ceGNr8fKqSkg5KxSOtgKhNfqadxMwE8zpM7Y-fIP6eFxhs4eC5aqHBvgx2s';
function b64u(s) { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); }
async function setupPush() {
  const box = document.createElement('button'); box.className = 'btn ghost sm'; $('#who').after(box);
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { box.textContent = 'الإشعارات غير مدعومة على هذا المتصفح'; box.disabled = true; return; }
  const reg = await navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
  const cur = await reg.pushManager.getSubscription();
  if (cur && Notification.permission === 'granted') { await saveSub(cur); box.textContent = '🔔 الإشعارات مفعّلة'; box.disabled = true; return; }
  box.textContent = '🔔 تفعيل إشعارات الطلبات';
  box.onclick = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('لازم تسمح بالإشعارات من إعدادات المتصفح'); return; }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUBLIC) });
      await saveSub(sub); box.textContent = '🔔 الإشعارات مفعّلة'; box.disabled = true; toast('تم تفعيل الإشعارات ✓');
    } catch (e) { console.error(e); toast('تعذر تفعيل الإشعارات'); }
  };
}
async function saveSub(sub) {
  const j = sub.toJSON();
  await sb.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: me.id }, { onConflict: 'endpoint' });
}
function notifyNew(n) {
  toast('طلب جديد وصل! 🔔');
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Vexora: طلب جديد 🔔', { body: 'عندك ' + n + ' طلب جديد في انتظار المراجعة', icon: 'assets/icon-192.png' }); } catch (e) {}
}

function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([id, name]) =>
    `<button class="tab${tab === id ? ' on' : ''}" data-t="${id}">${name}${id === 'orders' ? `<span class="bdg" id="ordBdg" style="display:none">0</span>` : ''}</button>`).join('');
  document.querySelectorAll('.tab').forEach(b => b.onclick = () => { tab = b.dataset.t; renderTabs(); renderPanel(); });
}

async function renderPanel(quiet) {
  if (tab === 'orders') return renderOrders(quiet);
  if (tab === 'products') return renderProducts();
  if (tab === 'stats') return renderStats();
  if (tab === 'reports') return renderReports();
  if (tab === 'inbox') return renderInbox();
  if (tab === 'campaign') return renderCampaign();
  if (tab === 'coupons') return renderCoupons();
  if (tab === 'banners') return renderBanners();
  if (tab === 'reviews') return renderReviews();
  if (tab === 'pages') return renderPages();
  if (tab === 'settings') return renderSettings();
  if (tab === 'cats') return renderSimple('categories', 'name_ar', 'الأقسام', 'اسم القسم');
  if (tab === 'payments') return renderPayments();
  if (tab === 'wa') return renderSimple('whatsapp_numbers', 'number', 'أرقام الواتساب', 'الرقم', true);
  if (tab === 'admins') return renderAdmins();
}

/* ---------- orders ---------- */
async function renderOrders(quiet) {
  const { data: orders } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
  const { data: items } = await sb.from('order_items').select('*').limit(500);
  const byOrder = {}; (items || []).forEach(i => { (byOrder[i.order_id] = byOrder[i.order_id] || []).push(i); });
  window._ord = orders || []; window._ordItems = byOrder;
  const { data: low } = await sb.from('products').select('name,stock').not('stock', 'is', null).lte('stock', LOW_STOCK).order('stock');
  const late = (orders || []).filter(isLate);
  const newCount = (orders || []).filter(o => o.status === 'new').length;
  const bdg = $('#ordBdg');
  if (bdg) { bdg.style.display = newCount ? '' : 'none'; bdg.textContent = newCount; }
  if (lastNewCount !== null && newCount > lastNewCount) notifyNew(newCount);
  if (false) { const n = (orders || []).find(o => o.status === 'new'); toast('طلب جديد وصل! 🔔' + (n ? (n.payment_method === 'cod' ? ' — الدفع عند الاستلام' : ' — دفع أونلاين') : '')); }
  lastNewCount = newCount;
  $('#panel').innerHTML = `<h2 class="pt">الطلبات (${(orders || []).length}) <button class="btn ghost sm" onclick="exportCsv()">⬇️ تصدير Excel/CSV</button></h2>` + ((low || []).length ? `<div class="latebar">📦 مخزون على وشك النفاد: ${(low || []).map(x => esc(x.name) + ' (' + x.stock + ')').join('، ')}</div>` : '') + (late.length ? `<div class="latebar">⚠️ فيه ${late.length} طلب جديد متأخر أكتر من ${LATE_H} ساعات ولسه ما اتراجعش</div>` : '') + ((orders || []).length ? orders.map(o => `
    <div class="row" style="align-items:flex-start">
      <div class="grow">
        <div><b class="${o.status === 'new' ? 'new' : (o.status === 'delivered' ? 'done-txt' : '')}">${esc(o.buyer_name)}</b>${isLate(o) ? ` <span class="latebdg">⚠️ متأخر ${Math.floor((Date.now() - new Date(o.created_at)) / 3600000)} ساعة</span>` : ''}
          ${o.buyer_phone ? `<span class="muted" style="direction:ltr"> ${esc(o.buyer_phone)}</span>` : ''}
          <span class="muted"> · ${new Date(o.created_at).toLocaleString('ar-EG')}</span></div>
        <div class="muted">${(byOrder[o.id] || []).map(i => `${esc(i.name_snapshot)}${i.size ? ' · مقاس ' + esc(i.size) : ''}${i.color ? ' · لون ' + esc(i.color) : ''} × ${i.qty} (${egp(i.line_total != null ? i.line_total : i.unit_price * i.qty)})`).join('، ')}</div>
        ${Number(o.discount_amount) > 0 || Number(o.shipping_fee) > 0 ? `<div class="muted">المنتجات ${egp(o.subtotal)}${Number(o.discount_amount) > 0 ? ` · كوبون ${esc(o.coupon_code || '')}: −${egp(o.discount_amount)}` : ''}${Number(o.shipping_fee) > 0 ? ` · شحن ${egp(o.shipping_fee)}` : ''}</div>` : ''}
        <div>الإجمالي: <b>${egp(o.total)}</b> · <span class="badge" style="background:${o.payment_method === 'cod' ? '#ff8a1f' : '#5b2a9e'}">${o.payment_method === 'cod' ? '💵 دفع عند الاستلام' : '📲 دفع أونلاين'}</span> ${o.proof_url ? `· <a class="prooflink" href="${o.proof_url}" target="_blank">📷 صورة التحويل</a>` : ''}</div>
        ${o.address_gov ? `<div class="muted">📍 ${esc(o.address_gov)} — ${esc(o.address_area || '')} — ${esc(o.address_street || '')} — ${esc(o.address_building || '')} — علامة: ${esc(o.address_landmark || '')}</div>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:stretch"><select class="stsel" onchange="setStatus('${o.id}', this.value)">${STATUSES.map(([v, n]) => `<option value="${v}"${(o.status === v || (o.status === 'done' && v === 'prepared')) ? ' selected' : ''}>${n}</option>`).join('')}</select>
      ${waPhone(o.buyer_phone) ? `<a class="btn sm" style="background:#25d366;text-align:center" target="_blank" rel="noopener" href="${waLink(o)}">💬 تأكيد واتساب</a>` : ''}
      <button class="btn ghost sm" onclick="printInvoice('${o.id}')">🖨️ فاتورة</button></div>
    </div>`).join('') : '<div class="empty">لا توجد طلبات بعد</div>');
}
const LATE_H = 3, LOW_STOCK = 3;
const isLate = o => o.status === 'new' && (Date.now() - new Date(o.created_at)) > LATE_H * 3600000;
function waPhone(ph) {
  let d = String(ph || '').replace(/\D/g, ''); if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '20' + d.slice(1);
  return d.length >= 10 ? d : '';
}
function waLink(o) {
  const msg = `أهلاً ${o.buyer_name}، شكرًا لطلبك من Vexora 💜\nرقم طلبك: ${o.id.slice(0, 8)}\nالإجمالي: ${egp(o.total)} (${o.payment_method === 'cod' ? 'الدفع عند الاستلام' : 'دفع أونلاين'})\nتم تأكيد الطلب وهنتواصل معاك قريب للتوصيل. تابع حالة طلبك من هنا: ${location.origin}${location.pathname.replace(/[^/]*$/, '')}?track=${o.id.slice(0, 8)}`;
  return 'https://wa.me/' + waPhone(o.buyer_phone) + '?text=' + encodeURIComponent(msg);
}
const itemTotal = i => i.line_total != null ? Number(i.line_total) : i.unit_price * i.qty;
window.exportCsv = () => {
  const stn = { new: 'جديد', prepared: 'قيد التجهيز', done: 'قيد التجهيز', shipping: 'في الطريق', delivered: 'تم التسليم' };
  const cell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [['رقم الطلب', 'التاريخ', 'الاسم', 'الموبايل', 'العنوان', 'المنتجات', 'المجموع الفرعي', 'الخصم', 'الشحن', 'الإجمالي', 'الدفع', 'الحالة']];
  (window._ord || []).forEach(o => rows.push([o.id.slice(0, 8), new Date(o.created_at).toLocaleString('en-GB'), o.buyer_name, o.buyer_phone || '',
    [o.address_gov, o.address_area, o.address_street, o.address_building, o.address_landmark].filter(Boolean).join(' - '),
    ((window._ordItems || {})[o.id] || []).map(i => `${i.name_snapshot}${i.size ? ' ' + i.size : ''}${i.color ? ' ' + i.color : ''} x${i.qty}`).join(' | '),
    o.subtotal, o.discount_amount, o.shipping_fee, o.total, o.payment_method === 'cod' ? 'عند الاستلام' : 'أونلاين', stn[o.status] || o.status]));
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vexora-orders-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('تم تجهيز الملف ✓');
};
window.printInvoice = id => {
  const o = (window._ord || []).find(x => x.id === id); if (!o) return;
  const items = (window._ordItems || {})[id] || [];
  const w = window.open('', '_blank'); if (!w) { toast('اسمح بالنوافذ المنبثقة لطباعة الفاتورة'); return; }
  const addr = [o.address_gov, o.address_area, o.address_street, o.address_building].filter(Boolean).map(esc).join(' - ');
  w.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>فاتورة ${o.id.slice(0, 8)}</title><style>
body{font-family:Tahoma,Arial,sans-serif;padding:24px;color:#222;max-width:720px;margin:auto}h1{margin:0;color:#5b2a9e}
table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #ccc;padding:6px 8px;text-align:right}th{background:#f3eefb}
.tot td{font-weight:bold}.box{border:1px solid #ccc;border-radius:8px;padding:10px;margin:10px 0}.sm{color:#555;font-size:.9rem}
@media print{button{display:none}}</style></head><body>
<h1>Vexora</h1><div class="sm">فاتورة / بوليصة شحن</div>
<div class="box"><b>رقم الطلب:</b> ${o.id.slice(0, 8)} · <b>التاريخ:</b> ${new Date(o.created_at).toLocaleString('ar-EG')}<br>
<b>العميل:</b> ${esc(o.buyer_name)}${o.buyer_phone ? ' · <b>الموبايل:</b> <span dir="ltr">' + esc(o.buyer_phone) + '</span>' : ''}<br>
<b>العنوان:</b> ${addr}${o.address_landmark ? '<br><b>أقرب علامة:</b> ' + esc(o.address_landmark) : ''}</div>
<table><tr><th>المنتج</th><th>الكمية</th><th>الإجمالي</th></tr>
${items.map(i => `<tr><td>${esc(i.name_snapshot)}${i.size ? ' · مقاس ' + esc(i.size) : ''}${i.color ? ' · لون ' + esc(i.color) : ''}</td><td>${i.qty}</td><td>${egp(itemTotal(i))}</td></tr>`).join('')}
<tr><td colspan="2">المنتجات</td><td>${egp(o.subtotal != null ? o.subtotal : o.total)}</td></tr>
${Number(o.discount_amount) > 0 ? `<tr><td colspan="2">خصم ${esc(o.coupon_code || '')}</td><td>− ${egp(o.discount_amount)}</td></tr>` : ''}
${Number(o.shipping_fee) > 0 ? `<tr><td colspan="2">الشحن</td><td>${egp(o.shipping_fee)}</td></tr>` : ''}
<tr class="tot"><td colspan="2">الإجمالي المطلوب</td><td>${egp(o.total)}</td></tr></table>
<div class="box"><b>الدفع:</b> ${o.payment_method === 'cod' ? 'عند الاستلام (يُحصَّل ' + egp(o.total) + ' من العميل)' : 'تم التحويل أونلاين'}</div>
<button onclick="print()">🖨️ طباعة</button></body></html>`);
  w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (e) {} }, 400);
};
const STATUSES = [['new', 'جديد'], ['prepared', 'قيد التجهيز'], ['shipping', 'في الطريق'], ['delivered', 'تم التسليم']];
window.setStatus = async (id, status) => { const { error } = await sb.from('orders').update({ status }).eq('id', id); toast(error ? 'تعذر تغيير الحالة' : 'تم تحديث الحالة ✓'); renderPanel(true); };

/* ---------- stats ---------- */
async function renderStats() {
  const [{ data: orders }, { data: items }] = await Promise.all([
    sb.from('orders').select('id,total,status,created_at').limit(5000),
    sb.from('order_items').select('order_id,name_snapshot,qty').limit(20000),
  ]);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const today = (orders || []).filter(o => new Date(o.created_at) >= start);
  const sum = a => a.reduce((s, o) => s + Number(o.total), 0);
  const ids = new Set((orders || []).map(o => o.id)), qty = {};
  (items || []).filter(i => ids.has(i.order_id)).forEach(i => { qty[i.name_snapshot] = (qty[i.name_snapshot] || 0) + i.qty; });
  const best = Object.entries(qty).sort((a, b) => b[1] - a[1])[0];
  const box = (t, v, s) => `<div class="stat"><div class="muted">${t}</div><div class="sv">${v}</div>${s ? `<div class="muted">${s}</div>` : ''}</div>`;
  $('#panel').innerHTML = `<h2 class="pt">الإحصائيات</h2><div class="statgrid">
    ${box('مبيعات اليوم', egp(sum(today)), today.length + ' طلب')}
    ${box('طلبات اليوم', today.length, '')}
    ${box('إجمالي الطلبات', (orders || []).length, 'مبيعات: ' + egp(sum(orders || [])))}
    ${box('الأكثر مبيعًا', best ? esc(best[0]) : '—', best ? best[1] + ' قطعة' : 'لا توجد طلبات بعد')}
    ${box('طلبات جديدة', (orders || []).filter(o => o.status === 'new').length, 'تحتاج مراجعة')}
    ${box('تم تسليمها', (orders || []).filter(o => o.status === 'delivered').length, '')}</div>`;
}

/* ---------- coupons ---------- */
async function renderCoupons() {
  const { data: rows } = await sb.from('coupons').select('*').order('created_at', { ascending: false });
  $('#panel').innerHTML = `<h2 class="pt">كوبونات الخصم</h2>
    <div class="panel" style="background:var(--cream);margin-bottom:14px"><div class="grid2">
      <div class="f"><label>كود الكوبون</label><input id="cc" style="direction:ltr" placeholder="مثال: VEX10"></div>
      <div class="f"><label>نوع الخصم</label><select id="ck"><option value="percent">نسبة %</option><option value="fixed">مبلغ ثابت (ج.م)</option></select></div>
      <div class="f"><label>قيمة الخصم</label><input id="cv" type="number" min="0" step="0.01" style="direction:ltr"></div>
      <div class="f"><label>أقل قيمة للطلب (اختياري)</label><input id="cm" type="number" min="0" step="0.01" style="direction:ltr"></div>
      <div class="f"><label>ينتهي في (اختياري)</label><input id="ce" type="datetime-local"></div></div>
      <button class="btn coral" id="addC">إضافة الكوبون</button></div>
    ${(rows || []).map(c => `<div class="row"><div class="grow"><b style="direction:ltr;display:inline-block">${esc(c.code)}</b> · ${c.kind === 'percent' ? c.value + '%' : egp(c.value)}${Number(c.min_order) > 0 ? ' · من ' + egp(c.min_order) : ''}${c.expires_at ? ' · ينتهي ' + new Date(c.expires_at).toLocaleDateString('ar-EG') : ''}${c.active ? '' : ' · (متوقف)'}</div>
      <button class="btn ghost sm" onclick="togC('${esc(c.code)}',${!c.active})">${c.active ? 'إيقاف' : 'تفعيل'}</button>
      <button class="btn danger sm" onclick="delC('${esc(c.code)}')">حذف</button></div>`).join('') || '<div class="empty">لا توجد كوبونات</div>'}`;
  $('#addC').onclick = async () => {
    const code = $('#cc').value.trim(), value = parseFloat($('#cv').value);
    if (!code || isNaN(value) || value <= 0) { toast('اكتب الكود وقيمة الخصم'); return; }
    if ($('#ck').value === 'percent' && value > 100) { toast('النسبة لا تزيد عن 100'); return; }
    const { error } = await sb.from('coupons').insert({ code, kind: $('#ck').value, value, min_order: parseFloat($('#cm').value) || 0, expires_at: $('#ce').value ? new Date($('#ce').value).toISOString() : null });
    toast(error ? 'الكود موجود بالفعل أو حدث خطأ' : 'تمت الإضافة ✓'); renderCoupons();
  };
}
window.togC = async (code, active) => { await sb.from('coupons').update({ active }).eq('code', code); renderCoupons(); };
window.delC = async code => { if (confirm('حذف الكوبون؟')) { await sb.from('coupons').delete().eq('code', code); renderCoupons(); } };

/* ---------- banners ---------- */
async function renderBanners() {
  const { data: rows } = await sb.from('banners').select('*').order('sort').order('created_at');
  $('#panel').innerHTML = `<h2 class="pt">بانرات العروض (بتتغير تلقائي في الرئيسية)</h2>
    <div class="panel" style="background:var(--cream);margin-bottom:14px">
      <div class="f"><label>عنوان العرض</label><input id="bt" maxlength="60" placeholder="مثال: خصم 20% على الملابس"></div>
      <div class="f"><label>سطر توضيحي (اختياري)</label><input id="bs" maxlength="90"></div>
      <div class="f"><label>صورة خلفية (اختياري)</label><input id="bimg" type="file" accept="image/*"></div>
      <button class="btn coral" id="addB">إضافة العرض</button></div>
    ${(rows || []).map(b => `<div class="row"><div class="th2">${b.image_url ? `<img src="${b.image_url}">` : '🎁'}</div><div class="grow"><b>${esc(b.title)}</b><div class="muted">${esc(b.subtitle || '')}${b.active ? '' : ' (متوقف)'}</div></div>
      <button class="btn ghost sm" onclick="togB('${b.id}',${!b.active})">${b.active ? 'إيقاف' : 'تفعيل'}</button>
      <button class="btn danger sm" onclick="delB('${b.id}')">حذف</button></div>`).join('') || '<div class="empty">لا توجد عروض</div>'}`;
  $('#addB').onclick = async () => {
    const title = $('#bt').value.trim(); if (!title) { toast('اكتب عنوان العرض'); return; }
    let image_url = null; const file = $('#bimg').files[0];
    if (file) {
      const path = `banner-${Date.now()}-${Math.random().toString(36).slice(2)}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`;
      const { error } = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
      if (error) { toast('فشل رفع الصورة'); return; }
      image_url = SUPABASE_URL + '/storage/v1/object/public/product-images/' + path;
    }
    const { error } = await sb.from('banners').insert({ title, subtitle: $('#bs').value.trim() || null, image_url });
    toast(error ? 'حدث خطأ' : 'تمت الإضافة ✓'); renderBanners();
  };
}
window.togB = async (id, active) => { await sb.from('banners').update({ active }).eq('id', id); renderBanners(); };
window.delB = async id => { if (confirm('حذف العرض؟')) { await sb.from('banners').delete().eq('id', id); renderBanners(); } };

/* ---------- reviews ---------- */
async function renderReviews() {
  const [{ data: rows }, { data: prods }] = await Promise.all([
    sb.from('reviews').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('products_public').select('id,name'),
  ]);
  const nm = {}; (prods || []).forEach(p => nm[p.id] = p.name);
  $('#panel').innerHTML = `<h2 class="pt">تقييمات العملاء (${(rows || []).length})</h2>` + ((rows || []).map(r => `<div class="row"><div class="grow"><b>${esc(r.name)}</b> <span style="color:#f5a623">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span> <span class="muted">· ${esc(nm[r.product_id] || '')}${r.hidden ? ' · (مخفي)' : ''}</span>
    ${r.comment ? `<div>${esc(r.comment)}</div>` : ''}${r.image_url ? `<a href="${esc(r.image_url)}" target="_blank" rel="noopener"><img src="${esc(r.image_url)}" style="max-width:90px;max-height:90px;border-radius:8px;margin-top:4px"></a>` : ''}</div>
    <button class="btn ghost sm" onclick="hideR('${r.id}',${!r.hidden})">${r.hidden ? 'إظهار' : 'إخفاء'}</button>
    <button class="btn danger sm" onclick="delR('${r.id}')">حذف</button></div>`).join('') || '<div class="empty">لا توجد تقييمات بعد</div>');
}
window.hideR = async (id, hidden) => { await sb.from('reviews').update({ hidden }).eq('id', id); renderReviews(); };
window.delR = async id => { if (confirm('حذف التقييم نهائيًا؟')) { await sb.from('reviews').delete().eq('id', id); renderReviews(); } };

/* ---------- info pages ---------- */
async function renderPages() {
  const { data: rows } = await sb.from('pages').select('*').order('slug');
  $('#panel').innerHTML = `<h2 class="pt">الصفحات (من نحن / سياسة الاسترجاع)</h2><div class="muted" style="margin-bottom:10px">النصوص الحالية مؤقتة. عدّلها بصياغتك.</div>` + (rows || []).map(g => `<div class="panel" style="background:var(--cream);margin-bottom:12px">
    <div class="f"><label>العنوان</label><input id="pt-${g.slug}" value="${esc(g.title)}"></div>
    <div class="f"><label>النص</label><textarea id="pb-${g.slug}" rows="7">${esc(g.body)}</textarea></div>
    <button class="btn coral" onclick="saveG('${g.slug}')">حفظ</button></div>`).join('');
}
window.saveG = async slug => {
  const { error } = await sb.from('pages').update({ title: $('#pt-' + slug).value.trim() || 'صفحة', body: $('#pb-' + slug).value, updated_at: new Date().toISOString() }).eq('slug', slug);
  toast(error ? 'تعذر الحفظ' : 'تم الحفظ ✓');
};

/* ---------- shipping settings ---------- */
async function renderSettings() {
  const { data: s } = await sb.from('settings').select('*').eq('id', 1).maybeSingle();
  $('#panel').innerHTML = `<h2 class="pt">إعدادات الشحن</h2><div class="panel" style="background:var(--cream)">
    <div class="f"><label>سعر الشحن (ج.م) — اكتب 0 للشحن المجاني</label><input id="sf" type="number" min="0" step="0.01" style="direction:ltr" value="${s ? s.shipping_fee : 0}"></div>
    <div class="f"><label>شحن مجاني عند طلب بقيمة (ج.م) أو أكثر — اتركه فاضي لو مفيش</label><input id="sm" type="number" min="0" step="0.01" style="direction:ltr" value="${s && s.free_shipping_min != null ? s.free_shipping_min : ''}"></div>
    <div class="f"><label>شريط الإعلان أعلى المتجر (اتركه فاضي لإخفائه)</label><input id="stx" maxlength="160" value="${esc(s && s.ticker_text || '')}" placeholder="مثال: خصم 20% لآخر اليوم"></div>
    <div class="f"><label>الحد الأدنى للطلب (ج.م) — اتركه فاضي لو مفيش</label><input id="smo" type="number" min="0" step="0.01" style="direction:ltr" value="${s && s.min_order != null ? s.min_order : ''}"></div>
    <button class="btn coral" id="saveS">حفظ</button></div>
    <div class="muted" style="margin-top:8px">الشحن حاليًا سعر واحد (بداية من كفر الشيخ). الحد الأدنى للشحن المجاني يُحسب بعد خصم الكوبون.</div>`;
  $('#saveS').onclick = async () => {
    const { error } = await sb.from('settings').update({ shipping_fee: parseFloat($('#sf').value) || 0, free_shipping_min: $('#sm').value === '' ? null : parseFloat($('#sm').value), ticker_text: $('#stx').value.trim() || null, min_order: $('#smo').value === '' ? null : parseFloat($('#smo').value) }).eq('id', 1);
    toast(error ? 'تعذر الحفظ' : 'تم الحفظ ✓');
  };
}

/* ---------- products ---------- */
let editId = null, imgFile = null;
async function renderProducts() {
  const [{ data: prods }, { data: cats }, { data: stk }, { data: cst }] = await Promise.all([
    sb.from('products_public').select('*').order('created_at', { ascending: false }),
    sb.from('categories').select('*').order('sort').order('name_ar'),
    sb.from('products').select('id,stock'),
    sb.from('product_costs').select('*'),
  ]);
  window._stock = {}; (stk || []).forEach(s => window._stock[s.id] = s.stock); window._cost = {}; (cst || []).forEach(c => window._cost[c.product_id] = Number(c.cost));
  editId = null; imgFile = null;
  $('#panel').innerHTML = `
    <h2 class="pt">المنتجات (${(prods || []).length})</h2>
    <div class="panel" style="background:var(--cream);margin-bottom:14px"><b>⬆️ رفع منتجات من ملف CSV</b>
      <div class="muted" style="margin:4px 0">من Excel: احفظ الملف بصيغة «CSV UTF-8». الأعمدة: الاسم، السعر، الوصف، القسم، سعر الخصم، المقاسات، الألوان، الكمية (الاسم والسعر إجباريين). الصور بتتضاف بعد كده من كل منتج.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" onclick="csvTemplate()">⬇️ نموذج الملف</button>
      <label class="btn sm" style="cursor:pointer">اختيار ملف<input id="csvf" type="file" accept=".csv,text/csv" style="display:none"></label></div><div id="csvres" style="margin-top:8px"></div></div>
    <div class="panel" style="background:var(--cream);margin-bottom:14px">
      <h2 class="pt" id="formTitle">إضافة منتج جديد</h2>
      <div class="grid2">
        <div class="f"><label>اسم المنتج</label><input id="pname"></div>
        <div class="f"><label>القسم</label><select id="pcat"><option value="">بدون قسم</option>${(cats || []).map(c => `<option value="${c.id}">${esc(c.name_ar)}</option>`).join('')}</select></div>
        <div class="f"><label>السعر (ج.م)</label><input id="pprice" type="number" min="0" step="0.01" style="direction:ltr"></div>
        <div class="f"><label>صورة المنتج</label><input id="pimg" type="file" accept="image/*" hidden>
        <button type="button" class="btn ghost" id="pimgBtn" style="width:100%">اختيار صورة 📷</button>
        <div class="muted" id="pimgName" style="margin-top:4px"></div></div>
      </div>
      <div class="f"><label>الوصف</label><textarea id="pdesc" rows="2"></textarea></div>
      <div class="grid2">
        <div class="f"><label>المقاسات (اختياري، افصل بفاصلة)</label><input id="psizes" placeholder="S, M, L, XL"></div>
        <div class="f"><label>الألوان (اختياري، افصل بفاصلة)</label><input id="pcolors" placeholder="أحمر, أسود, أبيض"></div>
      </div>
      <div class="grid2">
        <div class="f"><label>سعر الشراء (ج.م) - للأدمن بس ومش بيظهر للعملاء</label><input id="pcost" type="number" min="0" step="0.01" style="direction:ltr" placeholder="مثال: 80"></div>
        <div class="f"><label>الكمية المتاحة (اختياري، بتنقص مع كل طلب)</label><input id="pstock" type="number" min="0" step="1" style="direction:ltr" placeholder="مثال: 10"></div>
        <div class="f"><label>عرض باقة: عدد القطع (اختياري، 2 فأكثر)</label><input id="pbq" type="number" min="2" step="1" style="direction:ltr" placeholder="مثال: 2"></div>
        <div class="f"><label>سعر الباقة الكلي (ج.م)</label><input id="pbp" type="number" min="0" step="0.01" style="direction:ltr" placeholder="مثال: 150"></div>
      </div>
      <div class="grid2">
        <div class="f"><label>سعر الخصم (اختياري)</label><input id="pdisc" type="number" min="0" step="0.01" style="direction:ltr"></div>
        <div></div>
        <div class="f"><label>الخصم يبدأ (اختياري)</label><input id="pds" type="datetime-local"></div>
        <div class="f"><label>الخصم ينتهي (اختياري)</label><input id="pde" type="datetime-local"></div>
      </div>
      <button class="btn coral" id="saveP">حفظ المنتج</button>
      <button class="btn ghost" id="cancelE" style="display:none">إلغاء التعديل</button>
    </div>
    <div id="plist">${(prods || []).map(p => `
      <div class="row">
        <div class="th2">${p.image_url ? `<img src="${p.image_url}">` : '🛍️'}</div>
        <div class="grow"><b>${esc(p.name)}</b> <span class="muted">${esc(p.category_name || '')}</span>
          <div class="muted">${(p.sizes || []).length ? 'مقاسات: ' + esc(p.sizes.join('/')) + ' · ' : ''}${(p.colors || []).length ? 'ألوان: ' + esc(p.colors.join('/')) + ' · ' : ''}${(window._stock || {})[p.id] != null ? ((window._stock[p.id] <= LOW_STOCK ? '<b style="color:#c0392b">⚠️ المتاح: ' : '📦 المتاح: ') + window._stock[p.id] + (window._stock[p.id] <= LOW_STOCK ? '</b>' : '') + ' · ') : ''}${(window._cost || {})[p.id] != null ? '💰 شراء: ' + egp(window._cost[p.id]) + ' · ' : ''}${((window._stock || {})[p.id] === 0) ? '<b style="color:#c0392b">نفدت · </b>' : ''}${p.bundle_qty ? '🎁 ' + p.bundle_qty + ' بـ ' + egp(p.bundle_price) + ' · ' : ''}${egp(p.price)}${p.discount_price ? ` → خصم: ${egp(p.discount_price)}` : ''}${p.active ? '' : ' · (مخفي)'}</div></div>
        <button class="btn ghost sm" onclick="editP('${p.id}')">تعديل</button>
        <button class="btn ${p.active ? 'ghost' : ''} sm" onclick="toggleP('${p.id}',${!p.active})">${p.active ? 'إخفاء' : 'إظهار'}</button>
        <button class="btn danger sm" onclick="delP('${p.id}')">حذف</button>
      </div>`).join('') || '<div class="empty">لا توجد منتجات بعد</div>'}</div>`;
  $('#saveP').onclick = () => saveProduct();
  $('#pimgBtn').onclick = () => $('#pimg').click();
  $('#pimg').onchange = () => { $('#pimgName').textContent = $('#pimg').files[0] ? '✅ ' + $('#pimg').files[0].name : ''; };
  $('#cancelE').onclick = renderProducts;
  window._prods = prods || [];
}

window.editP = id => {
  const p = (window._prods || []).find(x => x.id === id); if (!p) return;
  editId = id;
  $('#formTitle').textContent = 'تعديل: ' + p.name;
  $('#pname').value = p.name; $('#pcat').value = p.category_id || '';
  $('#pprice').value = p.price; $('#pdesc').value = p.description || '';
  $('#pdisc').value = p.discount_price ?? '';
  $('#pstock').value = (window._stock || {})[id] ?? ''; $('#pcost').value = (window._cost || {})[id] ?? ''; $('#pbq').value = p.bundle_qty ?? ''; $('#pbp').value = p.bundle_price ?? '';
  $('#psizes').value = (p.sizes || []).join(', '); $('#pcolors').value = (p.colors || []).join(', ');
  $('#pds').value = p.discount_starts_at ? toLocal(p.discount_starts_at) : '';
  $('#pde').value = p.discount_ends_at ? toLocal(p.discount_ends_at) : '';
  $('#cancelE').style.display = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
function splitList(v) { return [...new Set(v.split(/[,،]/).map(x => x.trim()).filter(Boolean))]; }
function toLocal(iso) { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
function toIso(v) { return v ? new Date(v).toISOString() : null; }

window.toggleP = async (id, active) => { await sb.from('products').update({ active }).eq('id', id); renderProducts(); };
window.delP = async id => { if (confirm('حذف المنتج نهائيًا؟')) { await sb.from('products').delete().eq('id', id); renderProducts(); } };

async function saveProduct() {
  const name = $('#pname').value.trim(), price = parseFloat($('#pprice').value);
  if (!name || isNaN(price)) { toast('اكتب الاسم والسعر'); return; }
  const bq = parseInt($('#pbq').value) || 0, bp = parseFloat($('#pbp').value);
  if ($('#pbq').value || $('#pbp').value) {
    if (bq < 2 || isNaN(bp) || bp <= 0) { toast('عرض الباقة: اكتب عدد القطع (2 فأكثر) وسعر الباقة'); return; }
    const unit = (!isNaN(parseFloat($('#pdisc').value)) && $('#pdisc').value) ? parseFloat($('#pdisc').value) : price;
    if (bp >= bq * unit) { toast('سعر الباقة لازم يكون أقل من سعر القطع منفصلة'); return; }
  }
  let image_url;
  const file = $('#pimg').files[0];
  if (file) {
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`;
    const { error } = await sb.storage.from('product-images').upload(path, file, { contentType: file.type });
    if (error) { toast('فشل رفع الصورة'); return; }
    image_url = SUPABASE_URL + '/storage/v1/object/public/product-images/' + path;
  }
  const row = {
    name, price,
    description: $('#pdesc').value.trim(),
    category_id: $('#pcat').value || null,
    sizes: splitList($('#psizes').value), colors: splitList($('#pcolors').value),
    bundle_qty: bq || null, bundle_price: bq ? bp : null,
    stock: $('#pstock').value === '' ? null : Math.max(0, parseInt($('#pstock').value) || 0),
    discount_price: $('#pdisc').value ? parseFloat($('#pdisc').value) : null,
    discount_starts_at: toIso($('#pds').value),
    discount_ends_at: toIso($('#pde').value),
  };
  if (image_url) row.image_url = image_url;
  let pid = editId, error;
  if (editId) ({ error } = await sb.from('products').update(row).eq('id', editId));
  else { const r = await sb.from('products').insert(row).select('id').single(); error = r.error; pid = r.data && r.data.id; }
  if (!error && pid) {
    const cv = $('#pcost').value;
    const r2 = cv === '' ? await sb.from('product_costs').delete().eq('product_id', pid) : await sb.from('product_costs').upsert({ product_id: pid, cost: Math.max(0, parseFloat(cv) || 0) });
    if (r2.error) error = r2.error;
  }
  toast(error ? 'حدث خطأ أثناء الحفظ' : 'تم الحفظ ✓');
  renderProducts();
}

/* ---------- generic simple lists ---------- */
async function renderSimple(table, field, title, label, isWa) {
  const { data: rows } = await sb.from(table).select('*').order('sort').order(field);
  $('#panel').innerHTML = `
    <h2 class="pt">${title}</h2>
    <div class="row">
      ${isWa ? '<input id="newLabel" placeholder="الاسم (مثال: خدمة العملاء)" style="width:150px">' : ''}
      <input id="newVal" class="grow" placeholder="${label}">
      <button class="btn" id="addRow">إضافة</button>
    </div>
    ${(rows || []).map(r => `
      <div class="row">
        ${isWa ? `<b style="width:150px">${esc(r.label)}</b>` : ''}
        <div class="grow" style="${isWa ? 'direction:ltr;text-align:right' : ''}">${esc(r[field])}</div>
        <button class="btn danger sm" onclick="delRow('${table}','${r.id}')">حذف</button>
      </div>`).join('') || '<div class="empty">فارغ</div>'}`;
  $('#addRow').onclick = async () => {
    const val = $('#newVal').value.trim(); if (!val) return;
    const row = table === 'categories' ? { name_ar: val }
      : isWa ? { number: val, label: ($('#newLabel') && $('#newLabel').value.trim()) || 'واتساب' }
      : { number: val, label: val };
    await sb.from(table).insert(row);
    renderSimple(table, field, title, label, isWa);
  };
}
window.delRow = async (table, id) => { await sb.from(table).delete().eq('id', id); renderPanel(); };

async function renderPayments() {
  const { data: rows } = await sb.from('payment_numbers').select('*').order('sort');
  $('#panel').innerHTML = `
    <h2 class="pt">أرقام التحويل</h2>
    <div class="row">
      <input id="newLabel" placeholder="الاسم (فودافون كاش، انستاباي...)" style="width:170px">
      <input id="newVal" class="grow" placeholder="الرقم" style="direction:ltr">
      <button class="btn" id="addRow">إضافة</button>
    </div>
    ${(rows || []).map(r => `
      <div class="row">
        <b style="width:170px">${esc(r.label)}</b>
        <div class="grow" style="direction:ltr;text-align:right">${esc(r.number)}</div>
        <button class="btn danger sm" onclick="delRow('payment_numbers','${r.id}')">حذف</button>
      </div>`).join('') || '<div class="empty">لا توجد أرقام بعد</div>'}`;
  $('#addRow').onclick = async () => {
    const number = $('#newVal').value.trim(); if (!number) return;
    const label = $('#newLabel').value.trim() || 'تحويل';
    await sb.from('payment_numbers').insert({ label, number });
    renderPayments();
  };
}

/* ---------- admins ---------- */
async function renderAdmins() {
  const [{ data: admins }, { data: invites }] = await Promise.all([
    sb.from('admins').select('*'),
    sb.from('admin_invites').select('*'),
  ]);
  $('#panel').innerHTML = `
    <h2 class="pt">المشرفون</h2>
    <div class="row">
      <input id="newAdmin" class="grow" placeholder="إيميل المشرف الجديد" style="direction:ltr" type="email">
      <button class="btn" id="addAdmin">إضافة دعوة</button>
    </div>
    <div class="muted" style="margin:6px 0 12px">بعد إضافة الإيميل، الشخص يفتح صفحة اللوحة ويعمل "إنشاء حساب مشرف جديد" بنفس الإيميل وكلمة سر يختارها من موبايله.</div>
    <h2 class="pt">مشرفون حاليون</h2>
    ${(admins || []).map(a => `
      <div class="row"><div class="grow" style="direction:ltr;text-align:right">${esc(a.email || a.id)}${a.id === me.id ? ' (أنت)' : ''}</div>
      ${a.id === me.id ? '' : `<button class="btn danger sm" onclick="delAdmin('${a.id}')">إزالة</button>`}</div>`).join('') || '<div class="empty">—</div>'}
    <h2 class="pt" style="margin-top:14px">دعوات معلقة</h2>
    ${(invites || []).map(i => `
      <div class="row"><div class="grow" style="direction:ltr;text-align:right">${esc(i.email)}</div>
      <button class="btn danger sm" onclick="delInvite('${esc(i.email)}')">إلغاء</button></div>`).join('') || '<div class="empty">لا توجد دعوات</div>'}`;
  $('#addAdmin').onclick = async () => {
    const email = $('#newAdmin').value.trim().toLowerCase();
    if (!email) return;
    const { error } = await sb.from('admin_invites').insert({ email });
    toast(error ? 'الإيميل مضاف بالفعل أو حدث خطأ' : 'تمت إضافة الدعوة ✓');
    renderAdmins();
  };
}
window.delAdmin = async id => { if (confirm('إزالة هذا المشرف؟')) { await sb.from('admins').delete().eq('id', id); renderAdmins(); } };
window.delInvite = async email => { await sb.from('admin_invites').delete().eq('email', email); renderAdmins(); };

boot().catch(() => {
  $('#authBox').style.display = '';
  $('#authErr').style.display = ''; $('#authErr').textContent = 'حصل خطأ في التحميل. حدّث الصفحة أو جرّب شبكة تانية.';
});

/* admin as its own installable app */
(function () {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  let dp = null; const b = document.getElementById('admInstall');
  if (matchMedia('(display-mode: standalone)').matches) return;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; b.style.display = ''; });
  b.onclick = async () => { if (dp) { dp.prompt(); await dp.userChoice; dp = null; b.style.display = 'none'; } };
})();

/* ---------- inbox ---------- */
async function renderInbox() {
  const { data: rows } = await sb.from('inquiries').select('*').order('created_at', { ascending: false }).limit(300);
  window._inq = rows || [];
  const open = (rows || []).filter(r => !r.handled).length;
  $('#panel').innerHTML = `<h2 class="pt">رسائل العملاء (${open} جديدة)</h2>` + ((rows || []).map(r => {
    const ph = waPhone(r.phone);
    const txt = r.kind === 'ask' ? `أهلاً ${r.name}، بخصوص سؤالك عن «${r.product_name || 'المنتج'}» في Vexora: ` : `أهلاً ${r.name}، المنتج «${r.product_name || ''}» اللي سألت عنه اتوفر في Vexora 💜`;
    return `<div class="row" style="${r.handled ? 'opacity:.55' : ''}"><div class="grow">
      <b>${esc(r.name)}</b> <span class="muted" dir="ltr">${esc(r.phone)}</span> · <span class="muted">${new Date(r.created_at).toLocaleString('ar-EG')}</span><br>
      <span class="bdgk">${r.kind === 'ask' ? '💬 سؤال' : '🔔 نبّهني لما يتوفر'}</span> <span class="muted">${esc(r.product_name || '')}</span>
      ${r.message ? `<div style="margin-top:4px">${esc(r.message)}</div>` : ''}</div>
      <div style="display:flex;flex-direction:column;gap:6px">
      ${ph ? `<a class="btn sm" style="background:#25d366;text-align:center" target="_blank" rel="noopener" href="https://wa.me/${ph}?text=${encodeURIComponent(txt)}">💬 رد واتساب</a>` : ''}
      <button class="btn ghost sm" onclick="inqDone('${r.id}',${!r.handled})">${r.handled ? 'إعادة فتح' : '✓ تم'}</button>
      <button class="btn danger sm" onclick="inqDel('${r.id}')">حذف</button></div></div>`;
  }).join('') || '<div class="empty">لا توجد رسائل بعد</div>');
}
window.inqDone = async (id, handled) => { await sb.from('inquiries').update({ handled }).eq('id', id); renderInbox(); };
window.inqDel = async id => { if (confirm('حذف الرسالة؟')) { await sb.from('inquiries').delete().eq('id', id); renderInbox(); } };

/* ---------- WhatsApp campaign (manual, one customer at a time) ---------- */
async function renderCampaign() {
  const { data: orders } = await sb.from('orders').select('buyer_name,buyer_phone,created_at,total').eq('marketing_optin', true).order('created_at', { ascending: false }).limit(5000);
  const m = {};
  (orders || []).forEach(o => { const ph = waPhone(o.buyer_phone); if (!ph) return; const c = m[ph] = m[ph] || { ph, name: o.buyer_name, n: 0, sum: 0 }; c.n++; c.sum += Number(o.total); });
  window._camp = Object.values(m);
  const msg = localStorage.getItem('vx_camp_msg') || 'أهلاً {الاسم} 💜 عندنا عرض جديد في Vexora! ادخل شوف: ' + location.origin + location.pathname.replace(/[^/]*$/, '');
  const done = JSON.parse(localStorage.getItem('vx_camp_done') || '[]');
  $('#panel').innerHTML = `<h2 class="pt">حملات واتساب (${window._camp.length} عميل وافق على العروض)</h2>
    <div class="muted" style="margin-bottom:8px">اكتب الرسالة، وبعدين اضغط "إرسال" قدام كل عميل: بيفتح واتساب والرسالة جاهزة وانت اللي بتضغط إرسال. مفيش إرسال تلقائي للكل (واتساب بيحظر ده، والخدمات المدفوعة مش مستخدمة). القائمة فيها بس العملاء اللي علّموا على «أوافق على عروض واتساب» وهم بيطلبوا. مفيش حد بيتضاف تلقائيًا.</div>
    <div class="f"><label>نص الرسالة ({الاسم} بيتبدل باسم العميل)</label><textarea id="campMsg" rows="4">${esc(msg)}</textarea></div>
    ${window._camp.map(c => `<div class="row" id="cr-${c.ph}" style="${done.includes(c.ph) ? 'opacity:.5' : ''}"><div class="grow"><b>${esc(c.name)}</b> <span class="muted" dir="ltr">${c.ph}</span><br><span class="muted">${c.n} طلب · ${egp(c.sum)}</span></div>
      <button class="btn sm" style="background:#25d366" onclick="campSend('${c.ph}')">💬 إرسال</button></div>`).join('') || '<div class="empty">لسه مفيش عملاء وافقوا على استلام العروض</div>'}
    ${done.length ? '<button class="btn ghost sm" onclick="campReset()">إعادة ضبط علامات "تم"</button>' : ''}`;
  $('#campMsg').oninput = e => localStorage.setItem('vx_camp_msg', e.target.value);
}
window.campSend = ph => {
  const c = window._camp.find(x => x.ph === ph); if (!c) return;
  const t = $('#campMsg').value.replace(/\{الاسم\}/g, c.name);
  const done = JSON.parse(localStorage.getItem('vx_camp_done') || '[]'); if (!done.includes(ph)) done.push(ph);
  localStorage.setItem('vx_camp_done', JSON.stringify(done));
  const r = document.getElementById('cr-' + ph); if (r) r.style.opacity = .5;
  window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
};
window.campReset = () => { localStorage.removeItem('vx_camp_done'); renderCampaign(); };

/* ---------- reports ---------- */
async function renderReports() {
  const since = new Date(Date.now() - 28 * 86400000).toISOString();
  const [{ data: orders }, { data: items }] = await Promise.all([
    sb.from('orders').select('id,total,status,created_at').gte('created_at', since).limit(5000),
    sb.from('order_items').select('order_id,name_snapshot,qty,unit_price,line_total,unit_cost').limit(20000),
  ]);
  const O = orders || [], now = Date.now(), W = 7 * 86400000;
  const inR = (o, a, b) => { const t = now - new Date(o.created_at); return t >= a && t < b; };
  const cur = O.filter(o => inR(o, 0, W)), prev = O.filter(o => inR(o, W, 2 * W));
  const sum = a => a.reduce((s, o) => s + Number(o.total), 0);
  const ids = new Set(cur.map(o => o.id)), prod = {};
  (items || []).filter(i => ids.has(i.order_id)).forEach(i => { const r = prod[i.name_snapshot] = prod[i.name_snapshot] || { q: 0, s: 0 }; r.q += i.qty; r.s += Number(i.line_total != null ? i.line_total : i.unit_price * i.qty); });
  let pr = 0, pq = 0, nocost = 0; (items || []).filter(i => ids.has(i.order_id)).forEach(i => { if (i.unit_cost == null) { nocost += i.qty; return; } pr += Number(i.line_total != null ? i.line_total : i.unit_price * i.qty) - Number(i.unit_cost) * i.qty; pq += i.qty; });
  const top = Object.entries(prod).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], dd = days.map(() => ({ n: 0, s: 0 }));
  O.forEach(o => { const d = dd[new Date(o.created_at).getDay()]; d.n++; d.s += Number(o.total); });
  const maxS = Math.max(1, ...dd.map(d => d.s));
  const best = dd.map((d, i) => [i, d]).sort((a, b) => b[1].s - a[1].s)[0];
  const diff = (c, p) => p ? ((c - p) / p * 100).toFixed(0) + '%' : '—';
  const box = (t, v, s) => `<div class="stat"><div class="muted">${t}</div><div class="sv">${v}</div>${s ? `<div class="muted">${s}</div>` : ''}</div>`;
  $('#panel').innerHTML = `<h2 class="pt">تقرير آخر 7 أيام</h2><div class="statgrid">
    ${box('الإيرادات (المبيعات)', egp(sum(cur)), 'الأسبوع اللي قبله: ' + egp(sum(prev)) + ' (' + diff(sum(cur), sum(prev)) + ')')}
    ${box('الربح (مبيعات - سعر الشراء)', pq ? egp(pr) : '—', nocost ? nocost + ' قطعة من غير سعر شراء مش محسوبة' : (pq ? 'قبل الشحن والخصومات' : 'سجّل سعر الشراء للمنتجات'))}
    ${box('عدد الطلبات', cur.length, 'قبلها: ' + prev.length)}
    ${box('متوسط الطلب', cur.length ? egp(sum(cur) / cur.length) : '—', '')}
    ${box('أفضل يوم (آخر 4 أسابيع)', best[1].n ? days[best[0]] : '—', best[1].n ? egp(best[1].s) + ' · ' + best[1].n + ' طلب' : '')}</div>
    <h3 class="pt" style="margin-top:14px">الأكثر مبيعًا هذا الأسبوع</h3>
    ${top.map(([n, r]) => `<div class="row"><div class="grow"><b>${esc(n)}</b></div><div>${r.q} قطعة · ${egp(r.s)}</div></div>`).join('') || '<div class="empty">لا توجد مبيعات هذا الأسبوع</div>'}
    <h3 class="pt" style="margin-top:14px">المبيعات حسب اليوم (آخر 4 أسابيع)</h3>
    ${dd.map((d, i) => `<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="width:62px;font-size:.85rem">${days[i]}</span><div style="flex:1;background:#eee;border-radius:8px;height:16px"><div style="width:${Math.round(d.s / maxS * 100)}%;background:var(--teal,#5b2a9e);height:16px;border-radius:8px"></div></div><span style="min-width:90px;font-size:.8rem">${egp(d.s)} (${d.n})</span></div>`).join('')}
    <div class="muted" style="margin-top:10px">الإيرادات = إجمالي ما دفعه العملاء. الربح = سعر البيع - سعر الشراء المسجل وقت الطلب، للمنتجات اللي ليها سعر شراء بس (من غير الشحن).</div>`;
}

/* ---------- bulk CSV import ---------- */
const CSV_H = ['الاسم', 'السعر', 'الوصف', 'القسم', 'سعر الخصم', 'المقاسات', 'الألوان', 'الكمية'];
window.csvTemplate = () => {
  const t = '\ufeff' + CSV_H.join(',') + '\r\n' + 'تيشرت قطن,150,قطن 100%,ملابس,120,"S,M,L","أبيض,أسود",20\r\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = 'vexora-products-template.csv'; document.body.appendChild(a); a.click(); a.remove();
};
function parseCsv(txt) {
  txt = txt.replace(/^\ufeff/, ''); const rows = []; let row = [], f = '', q = false;
  const first = txt.split('\n')[0], sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += ch;
  }
  if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
document.addEventListener('change', async e => {
  if (!e.target || e.target.id !== 'csvf' || !e.target.files[0]) return;
  const rows = parseCsv(await e.target.files[0].text()), head = rows.shift() || [];
  const idx = n => head.findIndex(h => h.trim() === n);
  const ix = { name: idx('الاسم'), price: idx('السعر'), desc: idx('الوصف'), cat: idx('القسم'), disc: idx('سعر الخصم'), sz: idx('المقاسات'), cl: idx('الألوان'), st: idx('الكمية') };
  if (ix.name < 0 || ix.price < 0) { $('#csvres').innerHTML = '<div class="notice">الملف لازم يبدأ بصف عناوين فيه «الاسم» و«السعر». حمّل النموذج.</div>'; return; }
  const { data: cats } = await sb.from('categories').select('id,name_ar'); const cm = {}; (cats || []).forEach(c => cm[c.name_ar.trim()] = c.id);
  const ok = [], bad = [];
  rows.forEach((r, i) => {
    const g = k => (ix[k] >= 0 ? (r[ix[k]] || '').trim() : ''), price = parseFloat(g('price')), disc = g('disc') ? parseFloat(g('disc')) : null, stock = g('st') === '' ? null : parseInt(g('st'));
    if (!g('name') || isNaN(price) || price < 0) { bad.push(i + 2); return; }
    if (disc != null && (isNaN(disc) || disc < 0 || disc >= price)) { bad.push(i + 2); return; }
    if (stock != null && (isNaN(stock) || stock < 0)) { bad.push(i + 2); return; }
    ok.push({ name: g('name'), price, description: g('desc') || null, category_id: cm[g('cat')] || null, discount_price: disc, sizes: splitList(g('sz')), colors: splitList(g('cl')), stock });
  });
  window._csvOk = ok;
  $('#csvres').innerHTML = `<div>✅ ${ok.length} منتج جاهز للرفع${bad.length ? ` · ⚠️ صفوف فيها مشكلة وهتتخطى: ${bad.join('، ')}` : ''}</div>${ok.length ? '<button class="btn coral sm" style="margin-top:6px" onclick="csvGo()">رفع المنتجات الآن</button>' : ''}`;
});
window.csvGo = async () => {
  const ok = window._csvOk || []; if (!ok.length) return;
  const { error } = await sb.from('products').insert(ok);
  toast(error ? 'تعذر الرفع' : 'تم رفع ' + ok.length + ' منتج ✓'); if (!error) renderProducts();
};
