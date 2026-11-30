/* Sawqly Store — admin panel */
const $ = s => document.querySelector(s);
const egp = n => (Math.round(n * 100) / 100).toLocaleString('en-EG') + ' ج.م';
const esc = s => (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 2400); }

let me = null, tab = 'orders', lastNewCount = 0;
const TABS = [['orders','الطلبات'],['products','المنتجات'],['cats','الأقسام'],['payments','أرقام التحويل'],['wa','أرقام الواتساب'],['admins','المشرفون']];

async function invitedEmails() {
  try {
    const { data } = await sb.rpc('pending_invite_emails');
    return data || [];
  } catch (e) { return []; }
}
async function showInviteHint() {
  const emails = await invitedEmails();
  if (emails.length) {
    $('.authbox .hint').innerHTML = 'إنشاء الحساب متاح فقط للإيميلات المضافة مسبقًا. الإيميل المضاف حاليًا: <b style="direction:ltr;display:inline-block">' + esc(emails.join(' ، ')) + '</b>';
  }
}
async function notAdminMsg() {
  const emails = await invitedEmails();
  return emails.length
    ? 'الإيميل ده مش مضاف كمشرف. أنشئ حساب جديد بالإيميل المضاف في الدعوة: ' + emails.join(' ، ')
    : 'هذا الحساب ليس مشرفًا. اطلب من المشرف الرئيسي إضافة إيميلك أولًا.';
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

async function pollOrders() { if (tab === 'orders') renderPanel(true); }

function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([id, name]) =>
    `<button class="tab${tab === id ? ' on' : ''}" data-t="${id}">${name}${id === 'orders' ? `<span class="bdg" id="ordBdg" style="display:none">0</span>` : ''}</button>`).join('');
  document.querySelectorAll('.tab').forEach(b => b.onclick = () => { tab = b.dataset.t; renderTabs(); renderPanel(); });
}

async function renderPanel(quiet) {
  if (tab === 'orders') return renderOrders(quiet);
  if (tab === 'products') return renderProducts();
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
  const newCount = (orders || []).filter(o => o.status === 'new').length;
  const bdg = $('#ordBdg');
  if (bdg) { bdg.style.display = newCount ? '' : 'none'; bdg.textContent = newCount; }
  if (!quiet && newCount > lastNewCount) toast('طلب جديد وصل! 🔔');
  lastNewCount = newCount;
  $('#panel').innerHTML = `<h2 class="pt">الطلبات (${(orders || []).length})</h2>` + ((orders || []).length ? orders.map(o => `
    <div class="row" style="align-items:flex-start">
      <div class="grow">
        <div><b class="${o.status === 'new' ? 'new' : 'done-txt'}">${esc(o.buyer_name)}</b>
          ${o.buyer_phone ? `<span class="muted" style="direction:ltr"> ${esc(o.buyer_phone)}</span>` : ''}
          <span class="muted"> · ${new Date(o.created_at).toLocaleString('ar-EG')}</span></div>
        <div class="muted">${(byOrder[o.id] || []).map(i => `${esc(i.name_snapshot)} × ${i.qty} (${egp(i.unit_price)})`).join('، ')}</div>
        <div><b>${egp(o.total)}</b> ${o.proof_url ? `· <a class="prooflink" href="${o.proof_url}" target="_blank">📷 صورة التحويل</a>` : ''}</div>
        ${o.address_gov ? `<div class="muted">📍 ${esc(o.address_gov)} — ${esc(o.address_area || '')} — ${esc(o.address_street || '')} — ${esc(o.address_building || '')} — علامة: ${esc(o.address_landmark || '')}</div>` : ''}
      </div>
      ${o.status === 'new'
        ? `<button class="btn sm" onclick="markDone('${o.id}')">تم التأكيد ✓</button>`
        : `<button class="btn ghost sm" onclick="markNew('${o.id}')">إعادة كجديد</button>`}
    </div>`).join('') : '<div class="empty">لا توجد طلبات بعد</div>');
}
window.markDone = async id => { await sb.from('orders').update({ status: 'done' }).eq('id', id); renderPanel(); };
window.markNew = async id => { await sb.from('orders').update({ status: 'new' }).eq('id', id); renderPanel(); };

/* ---------- products ---------- */
let editId = null, imgFile = null;
async function renderProducts() {
  const [{ data: prods }, { data: cats }] = await Promise.all([
    sb.from('products_public').select('*').order('created_at', { ascending: false }),
    sb.from('categories').select('*').order('sort').order('name_ar'),
  ]);
  editId = null; imgFile = null;
  $('#panel').innerHTML = `
    <h2 class="pt">المنتجات (${(prods || []).length})</h2>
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
          <div class="muted">${egp(p.price)}${p.discount_price ? ` → خصم: ${egp(p.discount_price)}` : ''}${p.active ? '' : ' · (مخفي)'}</div></div>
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
  $('#pds').value = p.discount_starts_at ? toLocal(p.discount_starts_at) : '';
  $('#pde').value = p.discount_ends_at ? toLocal(p.discount_ends_at) : '';
  $('#cancelE').style.display = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
function toLocal(iso) { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
function toIso(v) { return v ? new Date(v).toISOString() : null; }

window.toggleP = async (id, active) => { await sb.from('products').update({ active }).eq('id', id); renderProducts(); };
window.delP = async id => { if (confirm('حذف المنتج نهائيًا؟')) { await sb.from('products').delete().eq('id', id); renderProducts(); } };

async function saveProduct() {
  const name = $('#pname').value.trim(), price = parseFloat($('#pprice').value);
  if (!name || isNaN(price)) { toast('اكتب الاسم والسعر'); return; }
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
    discount_price: $('#pdisc').value ? parseFloat($('#pdisc').value) : null,
    discount_starts_at: toIso($('#pds').value),
    discount_ends_at: toIso($('#pde').value),
  };
  if (image_url) row.image_url = image_url;
  const { error } = editId
    ? await sb.from('products').update(row).eq('id', editId)
    : await sb.from('products').insert(row);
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
