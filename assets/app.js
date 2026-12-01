/* Vexora — storefront */
const state = { products: [], categories: [], payments: [], wa: [], cart: {}, cat: 'all', q: '' };

const $ = s => document.querySelector(s);
const egp = n => (Math.round(n * 100) / 100).toLocaleString('en-EG') + ' ج.م';

/* Arabic text normalization for tolerant search */
function norm(s) {
  return (s || '').toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[ً-ْٰ]/g, '')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const m = a.length, n = b.length, d = [];
  for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i === 0 ? j : 0; }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[m][n];
}
function matches(p, q) {
  const hay = norm(p.name + ' ' + (p.description || '') + ' ' + (p.category_name || ''));
  const qn = norm(q);
  if (!qn) return true;
  if (hay.includes(qn)) return true;
  const hts = hay.split(' ');
  return qn.split(' ').every(qt => hts.some(ht => ht.includes(qt) || (qt.length > 2 && lev(ht, qt) <= 1)));
}
function similar(p) {
  const toks = norm(p.name).split(' ').filter(t => t.length > 2);
  return state.products.filter(x => x.id !== p.id &&
    (x.category_id === p.category_id || toks.some(t => norm(x.name).includes(t))));
}

async function load() {
  const [{ data: prods }, { data: cats }, { data: pays }, { data: was }] = await Promise.all([
    sb.from('products_public').select('*').eq('active', true).order('created_at', { ascending: false }),
    sb.from('categories').select('*').order('sort').order('name_ar'),
    sb.from('payment_numbers').select('*').eq('active', true).order('sort'),
    sb.from('whatsapp_numbers').select('*').eq('active', true).order('sort'),
  ]);
  state.products = prods || []; state.categories = cats || [];
  state.payments = pays || []; state.wa = was || [];
  renderCats(); renderGrid(); renderWa(); loadCart(); renderCart();
}

function renderCats() {
  const el = $('#cats');
  el.innerHTML = '';
  const mk = (id, name) => {
    const b = document.createElement('button');
    b.className = 'chip' + (state.cat === id ? ' on' : '');
    b.textContent = name;
    b.onclick = () => { state.cat = id; renderCats(); renderGrid(); };
    el.appendChild(b);
  };
  mk('all', 'الكل');
  state.categories.forEach(c => mk(c.id, c.name_ar));
}

function priceHtml(p) {
  if (p.discount_active)
    return `<span class="now">${egp(p.effective_price)}</span><span class="old">${egp(p.price)}</span><span class="badge">خصم</span>`;
  return `<span class="now">${egp(p.price)}</span>`;
}

function renderGrid() {
  const grid = $('#grid'), simT = $('#simTitle');
  let list = state.products.filter(p => state.cat === 'all' || p.category_id === state.cat);
  let title = '';
  if (state.q) {
    const hits = list.filter(p => matches(p, state.q));
    if (hits.length) { list = hits; }
    else {
      const sims = [...new Map(state.products.filter(p => matches(p, state.q.split(' ')[0] || '')).map(p => [p.id, p])).values()];
      list = sims.length ? sims : [];
      title = sims.length ? 'لا توجد نتائج مطابقة تمامًا — منتجات مشابهة:' : 'لا توجد منتجات مطابقة لبحثك';
    }
  }
  simT.style.display = title ? '' : 'none'; simT.textContent = title;
  if (!list.length) {
    grid.innerHTML = `<div class="empty">${state.products.length ? 'لا توجد منتجات هنا حاليًا' : 'المنتجات قادمة قريبًا بإذن الله 🛍️'}</div>`;
    return;
  }
  grid.innerHTML = list.map(p => `
    <div class="pcard">
      <div class="img">${p.image_url ? `<img src="${p.image_url}" alt="" loading="lazy">` : '🛍️'}</div>
      <div class="body">
        ${p.category_name ? `<span class="cat">${p.category_name}</span>` : ''}
        <h3>${esc(p.name)}</h3>
        ${p.description ? `<div class="desc">${esc(p.description)}</div>` : ''}
        <div class="price">${priceHtml(p)}</div>
        <div class="actions">
          <button class="btn-add" onclick="addCart('${p.id}')">أضف للسلة</button>
          <button class="btn-buy" onclick="buyNow('${p.id}')">اشترِ الآن</button>
        </div>
      </div>
    </div>`).join('');
}

function esc(s) { return (s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* cart */
function loadCart() { try { state.cart = JSON.parse(localStorage.getItem('sawqly_cart') || '{}'); } catch { state.cart = {}; } }
function saveCart() { localStorage.setItem('sawqly_cart', JSON.stringify(state.cart)); renderCart(); }
function addCart(id) { state.cart[id] = (state.cart[id] || 0) + 1; saveCart(); toast('تمت الإضافة للسلة ✓'); openDrawer(); }
function buyNow(id) { state.cart = { [id]: 1 }; saveCart(); openCheckout(); }
function setQty(id, q) { if (q <= 0) delete state.cart[id]; else state.cart[id] = q; saveCart(); }
function cartItems() {
  return Object.entries(state.cart)
    .map(([id, qty]) => ({ p: state.products.find(x => x.id === id), qty }))
    .filter(x => x.p);
}
function cartTotal() { return cartItems().reduce((s, x) => s + x.p.effective_price * x.qty, 0); }

function renderCart() {
  const items = cartItems();
  $('#cartCount').textContent = items.reduce((s, x) => s + x.qty, 0);
  $('#cartTotal').textContent = egp(cartTotal());
  $('#citems').innerHTML = items.length ? items.map(({ p, qty }) => `
    <div class="citem">
      <div class="th">${p.image_url ? `<img src="${p.image_url}">` : '🛍️'}</div>
      <div class="inf"><div class="nm">${esc(p.name)}</div><div class="pr">${egp(p.effective_price)}</div></div>
      <div class="qty">
        <button onclick="setQty('${p.id}',${qty + 1})">+</button><b>${qty}</b>
        <button onclick="setQty('${p.id}',${qty - 1})">−</button>
        <button class="rm" onclick="setQty('${p.id}',0)">🗑</button>
      </div>
    </div>`).join('') : '<div class="empty">السلة فارغة</div>';
}

function openDrawer() { $('#drawer').classList.add('open'); $('#overlay').classList.add('on'); }
function closeDrawer() { $('#drawer').classList.remove('open'); $('#overlay').classList.remove('on'); }
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 2200); }

/* checkout */
let proofFile = null, proofDataUrl = null;
function openCheckout() {
  if (!cartItems().length) return;
  closeDrawer();
  const m = $('#modal'); m.classList.add('open');
  proofFile = null; proofDataUrl = null;
  $('#modalBody').innerHTML = `
    <h2>إتمام الطلب</h2>
    <div class="f"><label>الاسم</label><input id="bname" placeholder="اسمك الكامل"></div>
    <div class="f"><label>رقم الموبايل (اختياري)</label><input id="bphone" inputmode="tel" placeholder="01xxxxxxxxx" style="direction:ltr;text-align:right"></div>
    <label style="font-weight:800;font-size:.9rem">عنوان التسليم بالتفصيل (مطلوب):</label>
    <div class="f"><label>المحافظة</label><input id="bgov" placeholder="مثال: كفر الشيخ"></div>
    <div class="f"><label>المنطقة / المدينة / المركز</label><input id="barea" placeholder="مثال: دسوق"></div>
    <div class="f"><label>الشارع</label><input id="bstreet" placeholder="اسم الشارع"></div>
    <div class="f"><label>العمارة / رقم المبنى والشقة</label><input id="bbuilding" placeholder="مثال: عمارة 5، الدور الثالث، شقة 9"></div>
    <div class="f"><label>أقرب علامة مميزة</label><input id="blandmark" placeholder="مثال: بجوار مسجد النور"></div>
    <label style="font-weight:800;font-size:.9rem">طريقة الدفع:</label>
    <div class="paychoice">
      <label class="pc on" id="pcCod"><input type="radio" name="pm" value="cod" checked> 💵 الدفع عند الاستلام</label>
      <label class="pc" id="pcOn"><input type="radio" name="pm" value="online"> 📲 الدفع أونلاين (تحويل)</label>
    </div>
    <div class="notice" id="codNote">هتدفع <b>${egp(cartTotal())}</b> كاش للمندوب عند استلام الطلب.</div>
    <div id="onlineBox" style="display:none">
    <label style="font-weight:800;font-size:.9rem">حوّل إجمالي الطلب <b style="color:var(--coral-d)">${egp(cartTotal())}</b> على أي رقم من:</label>
    <div class="paylist">${state.payments.map(p => `
      <div class="payrow"><span class="lbl">${esc(p.label)}</span><span class="num">${esc(p.number)}</span>
      <button class="cp" onclick="copyNum(this,'${esc(p.number)}')">نسخ</button></div>`).join('') || '<div class="notice">سيتم إضافة أرقام التحويل قريبًا</div>'}</div>
    <div class="f"><label>صورة إثبات التحويل (سكرين شوت)</label>
      <div class="up" id="upBox">اضغط لاختيار الصورة 📷<input type="file" id="proof" accept="image/*" hidden></div></div>
    <div class="notice">تأكد أن المبلغ المحوَّل مطابق للإجمالي المعروض شاملًا أي خصم. الطلب لن يُعتمد بدون إثبات التحويل.</div>
    </div>
    <button class="submit" id="submitOrder">تأكيد الطلب</button>`;
  document.querySelectorAll('input[name=pm]').forEach(r => r.onchange = () => {
    const on = document.querySelector('input[name=pm]:checked').value === 'online';
    $('#onlineBox').style.display = on ? '' : 'none'; $('#codNote').style.display = on ? 'none' : '';
    $('#pcOn').classList.toggle('on', on); $('#pcCod').classList.toggle('on', !on);
  });
  const up = $('#upBox'), inp = $('#proof');
  up.onclick = () => inp.click();
  inp.onchange = () => {
    proofFile = inp.files[0];
    if (proofFile) {
      const r = new FileReader();
      r.onload = e => { proofDataUrl = e.target.result; up.innerHTML = `✅ تم اختيار الصورة<img src="${proofDataUrl}">`; };
      r.readAsDataURL(proofFile);
    }
  };
  $('#submitOrder').onclick = submitOrder;
}
function copyNum(btn, num) {
  navigator.clipboard.writeText(num).then(() => {
    btn.textContent = 'تم النسخ ✓'; btn.classList.add('done');
    setTimeout(() => { btn.textContent = 'نسخ'; btn.classList.remove('done'); }, 1800);
  });
}
function closeModal() { $('#modal').classList.remove('open'); }

async function submitOrder() {
  const name = $('#bname').value.trim(), phone = $('#bphone').value.trim();
  const gov = $('#bgov').value.trim(), area = $('#barea').value.trim(), street = $('#bstreet').value.trim(),
        building = $('#bbuilding').value.trim(), landmark = $('#blandmark').value.trim();
  if (!name) { toast('اكتب اسمك أولًا'); return; }
  if (!gov || !area || !street || !building || !landmark) { toast('اكتب عنوان التسليم كاملًا بالتفصيل'); return; }
  const pm = document.querySelector('input[name=pm]:checked').value;
  if (pm === 'online' && !proofFile) { toast('ارفع صورة إثبات التحويل'); return; }
  const btn = $('#submitOrder'); btn.disabled = true; btn.textContent = 'جاري إرسال الطلب...';
  try {
    let proofUrl = null;
    if (pm === 'online') {
      const ext = (proofFile.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: upErr } = await sb.storage.from('order-proofs').upload(path, proofFile, { contentType: proofFile.type });
      if (upErr) throw upErr;
      proofUrl = SUPABASE_URL + '/storage/v1/object/public/order-proofs/' + path;
    }
    const orderId = crypto.randomUUID();
    const { error: oErr } = await sb.from('orders').insert({ id: orderId, buyer_name: name, buyer_phone: phone, proof_url: proofUrl, payment_method: pm, address_gov: gov, address_area: area, address_street: street, address_building: building, address_landmark: landmark });
    if (oErr) throw oErr;
    const items = cartItems().map(({ p, qty }) => ({ order_id: orderId, product_id: p.id, qty }));
    const { error: iErr } = await sb.from('order_items').insert(items);
    if (iErr) throw iErr;
    state.cart = {}; saveCart();
    $('#modalBody').innerHTML = `
      <div class="success"><div class="big">✅</div><h2>تم استلام طلبك!</h2>
      <p>${pm === 'cod' ? 'هيتواصل معاك فريقنا لتأكيد الطلب، وتدفع كاش عند الاستلام.' : 'سيراجع المشرفون إثبات التحويل وسيتم تأكيد طلبك.'} رقم الطلب:<br><b style="direction:ltr">${orderId.slice(0, 8)}</b></p>
      <button class="submit" onclick="closeModal()">تم</button></div>`;
  } catch (e) {
    console.error(e);
    toast('حدث خطأ، حاول مرة أخرى');
    btn.disabled = false; btn.textContent = 'تأكيد الطلب';
  }
}

function renderWa() {
  $('#waList').innerHTML = state.wa.map(w =>
    `<a href="https://wa.me/${w.number.replace(/[^\d]/g, '')}" target="_blank" rel="noopener">📱 ${esc(w.label)}</a>`).join('');
}

$('#search').addEventListener('input', e => { state.q = e.target.value; renderGrid(); });
$('#cartBtn').onclick = openDrawer;
$('#closeDrawer').onclick = closeDrawer;
$('#overlay').onclick = closeDrawer;
$('#closeModal').onclick = closeModal;
$('#checkoutBtn').onclick = openCheckout;

load();
