/* Vexora — storefront */
const state = { products: [], categories: [], payments: [], wa: [], settings: { shipping_fee: 0, free_shipping_min: null }, quote: { discount: 0, shipping: 0, code: null }, cart: {}, cat: 'all', q: '', ratings: {}, favs: [], onlyFavs: false, sold: [], banners: [], pages: {} };

const $ = s => document.querySelector(s);
const egp = n => (Math.round(n * 100) / 100).toLocaleString('en-EG') + ' ج.م';

/* Arabic text normalization for tolerant search */
function norm(s) {
  return (s || '').toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ـ/g, '').replace(/(.)\1+/g, '$1')
    .replace(/[ً-ْٰ]/g, '')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function lev(a, b, mx) {
  if (Math.abs(a.length - b.length) > mx) return 9;
  const m = a.length, n = b.length, d = [];
  for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i === 0 ? j : 0; }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[m][n];
}
const tol = s => s.length >= 7 ? 2 : s.length >= 4 ? 1 : 0;
function matches(p, q) {
  const hay = norm(p.name + ' ' + (p.description || '') + ' ' + (p.category_name || ''));
  const qn = norm(q);
  if (!qn) return true;
  const hc = hay.replace(/ /g, ''), qc = qn.replace(/ /g, '');
  if (hc.includes(qc)) return true;
  const hts = hay.split(' ').filter(Boolean);
  const cand = hts.slice(); for (let i = 0; i < hts.length - 1; i++) cand.push(hts[i] + hts[i + 1]);
  if (qc.length >= 4 && cand.some(h => lev(h, qc, tol(qc)) <= tol(qc))) return true;
  return qn.split(' ').every(qt => cand.some(h => h.includes(qt) || (qt.length >= 4 && lev(h, qt, tol(qt)) <= tol(qt)) || (qt.length >= 4 && h.length > qt.length && lev(h.slice(0, qt.length + 1), qt, 1) <= 1)));
}
function similar(p) {
  const toks = norm(p.name).split(' ').filter(t => t.length > 2);
  return state.products.filter(x => x.id !== p.id &&
    (x.category_id === p.category_id || toks.some(t => norm(x.name).includes(t))));
}

async function load() {
  const [{ data: prods }, { data: cats }, { data: pays }, { data: was }, { data: sett }, { data: rat }, { data: bans }, { data: sold }, { data: pgs }] = await Promise.all([
    sb.from('products_public').select('*').eq('active', true).order('created_at', { ascending: false }),
    sb.from('categories').select('*').order('sort').order('name_ar'),
    sb.from('payment_numbers').select('*').eq('active', true).order('sort'),
    sb.from('whatsapp_numbers').select('*').eq('active', true).order('sort'),
    sb.from('settings').select('*').eq('id', 1).maybeSingle(),
    sb.from('product_ratings').select('*'),
    sb.from('banners').select('*').eq('active', true).order('sort').order('created_at'),
    sb.rpc('best_sellers', { p_limit: 8 }),
    sb.from('pages').select('slug,title,body'),
  ]);
  state.ratings = {}; (rat || []).forEach(r => state.ratings[r.product_id] = r);
  state.banners = bans || []; state.sold = sold || [];
  state.pages = {}; (pgs || []).forEach(g => state.pages[g.slug] = g);
  try { state.favs = JSON.parse(localStorage.getItem('vex_favs') || '[]'); } catch { state.favs = []; }
  if (sett) state.settings = sett;
  renderTicker();
  state.products = prods || []; state.categories = cats || [];
  state.payments = pays || []; state.wa = was || [];
  renderBanners(); renderCats(); renderHome(); renderGrid(); renderWa(); loadCart(); renderCart();
  const pp = new URLSearchParams(location.search).get('p');
  if (pp && pp.length >= 6) { const f = state.products.find(x => x.id.startsWith(pp)); if (f) openProduct(f.id); }
}

function renderCats() {
  const el = $('#cats');
  el.innerHTML = '';
  const mk = (id, name) => {
    const b = document.createElement('button');
    b.className = 'chip' + (state.cat === id ? ' on' : '');
    b.textContent = name;
    b.onclick = () => { state.cat = id; state.onlyFavs = false; renderCats(); renderHome(); renderGrid(); };
    el.appendChild(b);
  };
  mk('all', 'الكل');
  state.categories.forEach(c => mk(c.id, c.name_ar));
  const fb = document.createElement('button');
  fb.className = 'chip fav' + (state.onlyFavs ? ' on' : '');
  fb.textContent = '❤️ المفضلة' + (state.favs.length ? ' (' + state.favs.length + ')' : '');
  fb.onclick = () => { state.onlyFavs = !state.onlyFavs; if (state.onlyFavs) state.cat = 'all'; renderCats(); renderHome(); renderGrid(); };
  el.appendChild(fb);
}

function cdHtml(p) { return p.discount_active && p.discount_ends_at ? `<div class="cd" data-end="${p.discount_ends_at}">⏳ <span>ينتهي العرض بعد</span> <b></b></div>` : ''; }
setInterval(() => { document.querySelectorAll('.cd').forEach(e => { const ms = new Date(e.dataset.end) - Date.now(); const b = e.querySelector('b'); if (ms <= 0) { e.style.display = 'none'; if (!e.dataset.done) { e.dataset.done = 1; load(); } return; } const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = String(Math.floor(s % 86400 / 3600)).padStart(2, '0'), m = String(Math.floor(s % 3600 / 60)).padStart(2, '0'), x = String(s % 60).padStart(2, '0'); b.textContent = (d ? d + (window.vxLang && vxLang() === 'en' ? 'd ' : ' يوم ') : '') + h + ':' + m + ':' + x; }); }, 1000);
function priceHtml(p) {
  if (p.discount_active)
    return `<span class="now">${egp(p.effective_price)}</span><span class="old">${egp(p.price)}</span><span class="badge">خصم</span>`;
  return `<span class="now">${egp(p.price)}</span>`;
}

function renderGrid() {
  const grid = $('#grid'), simT = $('#simTitle');
  let list = state.products.filter(p => (state.cat === 'all' || p.category_id === state.cat) && (!state.onlyFavs || state.favs.includes(p.id)));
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
  list = applySort(list);
  simT.style.display = title ? '' : 'none'; simT.textContent = title;
  if (!list.length) {
    grid.innerHTML = `<div class="empty">${state.onlyFavs ? 'لسه ما ضفتش منتجات للمفضلة. اضغط على ❤️ في أي منتج.' : state.products.length ? 'لا توجد منتجات هنا حاليًا' : 'المنتجات قادمة قريبًا بإذن الله 🛍️'}</div>`;
    return;
  }
  grid.innerHTML = list.map(p => `
    <div class="pcard" id="card-${p.id}">
      <div class="img" onclick="openProduct('${p.id}')">${p.image_url ? `<img src="${p.image_url}" alt="" loading="lazy">` : '🛍️'}<button class="favbtn${state.favs.includes(p.id) ? ' on' : ''}" aria-label="المفضلة" onclick="event.stopPropagation();toggleFav('${p.id}')">${state.favs.includes(p.id) ? '❤️' : '🤍'}</button></div>
      <div class="body">
        ${stockBadge(p)}
        ${p.category_name ? `<span class="cat">${p.category_name}</span>` : ''}
        <h3 onclick="openProduct('${p.id}')" style="cursor:pointer">${esc(p.name)}</h3>
        ${ratingHtml(p.id)}
        ${p.description ? `<div class="desc">${esc(p.description)}</div>` : ''}
        <div class="price">${priceHtml(p)}</div>${cdHtml(p)}
        ${bundleHtml(p)}
        ${(p.sizes || []).length ? `<select class="opt" id="sz-${p.id}"><option value="">اختر المقاس</option>${p.sizes.map(s => `<option>${esc(s)}</option>`).join('')}</select>` : ''}
        ${(p.colors || []).length ? `<select class="opt" id="cl-${p.id}"><option value="">اختر اللون</option>${p.colors.map(s => `<option>${esc(s)}</option>`).join('')}</select>` : ''}
        ${soldOut(p) ? '<div class="soldout">نفدت الكمية</div>' : `<div class="actions">
          <button class="btn-add" onclick="addCart('${p.id}')">أضف للسلة</button>
          <button class="btn-buy" onclick="buyNow('${p.id}')">اشترِ الآن</button>
        </div>
        ${state.wa.length ? `<button class="btn-wa" onclick="waOrder('${p.id}')">📱 اطلب عبر واتساب</button>` : ''}`}
      </div>
    </div>`).join('');
}

function ratingHtml(id) {
  const r = state.ratings[id];
  return `<button class="rate" onclick="openReviews('${id}')">${r ? `<span class="stars">★</span> <b>${Number(r.avg_rating).toFixed(1)}</b> <span class="muted2">(${r.cnt} تقييم)</span>` : '<span class="muted2">☆ كن أول من يقيّم</span>'}</button>`;
}
function toggleFav(id) {
  const i = state.favs.indexOf(id);
  if (i >= 0) state.favs.splice(i, 1); else state.favs.push(id);
  localStorage.setItem('vex_favs', JSON.stringify(state.favs));
  renderCats(); renderGrid();
}
function mini(p) {
  return `<div class="mini" onclick="gotoProduct('${p.id}')"><div class="mi">${p.image_url ? `<img src="${p.image_url}" alt="" loading="lazy">` : '🛍️'}</div><div class="mn">${esc(p.name)}</div><div class="mp">${egp(p.effective_price)}</div></div>`;
}
function renderHome() {
  const el = $('#home'), show = state.cat === 'all' && !state.q && !state.onlyFavs;
  let h = '';
  if (show) {
    const best = state.sold.map(s => state.products.find(p => p.id === s.product_id)).filter(Boolean);
    if (best.length) h += `<h2 class="sec">🔥 الأكثر مبيعًا</h2><div class="hrow">${best.map(mini).join('')}</div>`;
    if (state.products.length >= 4) h += `<h2 class="sec">✨ وصل حديثًا</h2><div class="hrow">${state.products.slice(0, 8).map(mini).join('')}</div>`;
    if (h) h += `<h2 class="sec">كل المنتجات</h2>`;
  }
  el.innerHTML = h; renderRecent();
}
function gotoProduct(id) {
  const c = document.getElementById('card-' + id); if (!c) return;
  c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1800);
}
/* banners */
let bIdx = 0, bTimer = null;
function renderBanners() {
  const el = $('#banners'); clearInterval(bTimer);
  if (!state.banners.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="bwrap">${state.banners.map((b, i) => `<div class="bslide${i === 0 ? ' on' : ''}">${b.image_url ? `<img src="${b.image_url}" alt="">` : ''}<div class="bt"><b>${esc(b.title)}</b>${b.subtitle ? `<span>${esc(b.subtitle)}</span>` : ''}</div></div>`).join('')}${state.banners.length > 1 ? `<div class="bdots">${state.banners.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>`;
  bIdx = 0;
  if (state.banners.length > 1) bTimer = setInterval(() => {
    const sl = el.querySelectorAll('.bslide'), dt = el.querySelectorAll('.bdots i');
    sl[bIdx].classList.remove('on'); dt[bIdx].classList.remove('on');
    bIdx = (bIdx + 1) % sl.length; sl[bIdx].classList.add('on'); dt[bIdx].classList.add('on');
  }, 4000);
}
/* reviews */
async function openReviews(id) {
  const p = state.products.find(x => x.id === id); if (!p) return;
  $('#modal').classList.add('open');
  $('#modalBody').innerHTML = `<h2>تقييمات: ${esc(p.name)}</h2><div id="rvlist" class="muted2">جاري التحميل...</div>
    <div class="rvform"><label style="font-weight:800">أضف تقييمك</label>
    <div class="starpick" id="starpick">${[1,2,3,4,5].map(n => `<button type="button" data-n="${n}">☆</button>`).join('')}</div>
    <div class="f"><input id="rvname" maxlength="40" placeholder="اسمك"></div>
    <div class="f"><textarea id="rvtext" rows="2" maxlength="500" placeholder="رأيك في المنتج (اختياري)"></textarea></div>
    <div class="f"><label class="rvph">📷 أضف صورة للمنتج (اختياري)<input id="rvimg" type="file" accept="image/*" style="display:none"></label><span id="rvimgn" class="muted2"></span></div>
    <button class="submit" id="rvgo">إرسال التقييم</button></div>`;
  let rating = 0;
  document.querySelectorAll('#starpick button').forEach(b => b.onclick = () => { rating = +b.dataset.n; document.querySelectorAll('#starpick button').forEach(x => { x.textContent = +x.dataset.n <= rating ? '★' : '☆'; x.classList.toggle('on', +x.dataset.n <= rating); }); });
  const load = async () => {
    const { data } = await sb.from('reviews').select('name,rating,comment,image_url,created_at').eq('product_id', id).eq('hidden', false).order('created_at', { ascending: false }).limit(30);
    $('#rvlist').innerHTML = (data || []).length ? data.map(r => `<div class="rv"><div><b>${esc(r.name)}</b> <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></div>${r.comment ? `<div>${esc(r.comment)}</div>` : ''}${r.image_url ? `<img class="rvimg" src="${esc(r.image_url)}" alt="" loading="lazy" onclick="window.open(this.src,'_blank')">` : ''}</div>`).join('') : 'لا توجد تقييمات بعد.';
  };
  load();
  $('#rvimg').onchange = e => { $('#rvimgn').textContent = e.target.files[0] ? 'تم اختيار الصورة ✓' : ''; };
  $('#rvgo').onclick = async () => {
    const done = JSON.parse(localStorage.getItem('vex_rated') || '[]');
    if (done.includes(id)) { toast('قيّمت المنتج ده قبل كده'); return; }
    const name = $('#rvname').value.trim();
    if (!rating) { toast('اختر عدد النجوم'); return; }
    if (!name) { toast('اكتب اسمك'); return; }
    let image_url = null; const f = $('#rvimg').files[0];
    if (f) {
      try {
        const blob = await shrinkImg(f); const path = Date.now() + '-' + Math.random().toString(36).slice(2) + '.jpg';
        const { error: ue } = await sb.storage.from('review-photos').upload(path, blob, { contentType: 'image/jpeg' });
        if (ue) throw ue; image_url = SUPABASE_URL + '/storage/v1/object/public/review-photos/' + path;
      } catch (e) { console.error(e); toast('تعذر رفع الصورة'); return; }
    }
    const { error } = await sb.from('reviews').insert({ product_id: id, name, rating, comment: $('#rvtext').value.trim() || null, image_url });
    if (error) { toast('تعذر إرسال التقييم'); return; }
    done.push(id); localStorage.setItem('vex_rated', JSON.stringify(done));
    toast('شكرًا على تقييمك ✓');
    const { data: rat } = await sb.from('product_ratings').select('*'); state.ratings = {}; (rat || []).forEach(r => state.ratings[r.product_id] = r);
    renderGrid(); closeModal();
  };
}
/* product details + share */
function productLink(id) { return new URL('p/' + id.slice(0, 8) + '.html', document.baseURI).href; }
function shareProduct(id) {
  const p = state.products.find(x => x.id === id); if (!p) return;
  const url = productLink(id);
  if (navigator.share) { navigator.share({ title: p.name + ' | Vexora', url }).catch(() => {}); return; }
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('تم نسخ رابط المنتج ✓'), () => prompt('انسخ الرابط:', url));
}
function openProduct(id) {
  const p = state.products.find(x => x.id === id); if (!p) return;
  try { const r = JSON.parse(localStorage.getItem('vx_recent') || '[]').filter(x => x !== id); r.unshift(id); localStorage.setItem('vx_recent', JSON.stringify(r.slice(0, 10))); } catch (e) {}
  closeDrawer(); $('#modal').classList.add('open');
  $('#modalBody').innerHTML = `<div class="pd">
    <div class="pdimg">${p.image_url ? `<img src="${p.image_url}" alt="${esc(p.name)}">` : '🛍️'}</div>
    ${p.category_name ? `<span class="cat">${esc(p.category_name)}</span>` : ''}
    <h2>${esc(p.name)}</h2>${ratingHtml(p.id)}
    <div class="price">${priceHtml(p)}</div>${cdHtml(p)}${bundleHtml(p)}
    ${p.description ? `<div class="pgbody" style="margin:8px 0">${esc(p.description)}</div>` : ''}
    ${(p.sizes || []).length ? `<select class="opt" id="msz-${p.id}"><option value="">اختر المقاس</option>${p.sizes.map(s => `<option>${esc(s)}</option>`).join('')}</select>` : ''}
    ${(p.colors || []).length ? `<select class="opt" id="mcl-${p.id}"><option value="">اختر اللون</option>${p.colors.map(s => `<option>${esc(s)}</option>`).join('')}</select>` : ''}
    ${soldOut(p) ? '<div class="soldout">نفدت الكمية</div>' : `<div class="actions"><button class="btn-add" onclick="addCart('${p.id}','m')">أضف للسلة</button><button class="btn-buy" onclick="buyNow('${p.id}','m')">اشترِ الآن</button></div>
    ${state.wa.length ? `<button class="btn-wa" onclick="waOrder('${p.id}','m')">📱 اطلب عبر واتساب</button>` : ''}`}
    <button class="btn-wa" style="margin-top:6px" onclick="shareProduct('${p.id}')">🔗 مشاركة المنتج</button>
    <div class="askrow"><button onclick="openInquiry('${p.id}','ask')">💬 اسأل عن المنتج</button><button onclick="openInquiry('${p.id}','notify')">🔔 نبّهني لما يتوفر</button></div></div>`;
}
/* cart suggestions */
const sugCache = {};
async function renderSuggest() {
  const el = $('#csug'), ids = Object.keys(state.cart).map(k => k.split('|')[0]);
  if (!ids.length) { el.innerHTML = ''; return; }
  const key = ids.sort().join(',');
  if (!sugCache[key]) {
    const { data } = await sb.rpc('also_bought', { p_ids: ids, p_limit: 6 });
    let list = (data || []).map(r => state.products.find(p => p.id === r.product_id)).filter(Boolean);
    if (list.length < 3) {
      const cats = new Set(ids.map(i => (state.products.find(p => p.id === i) || {}).category_id));
      const more = state.products.filter(p => !ids.includes(p.id) && !list.includes(p)).sort((a, b) => (cats.has(b.category_id) ? 1 : 0) - (cats.has(a.category_id) ? 1 : 0));
      list = list.concat(more);
    }
    sugCache[key] = list.slice(0, 4).map(p => p.id);
  }
  const items = sugCache[key].map(i => state.products.find(p => p.id === i)).filter(p => p && !ids.includes(p.id));
  el.innerHTML = items.length ? `<div class="sugt">قد يعجبك أيضًا</div><div class="hrow">${items.map(p => `<div class="mini" onclick="openProduct('${p.id}')"><div class="mi">${p.image_url ? `<img src="${p.image_url}" alt="" loading="lazy">` : '🛍️'}</div><div class="mn">${esc(p.name)}</div><div class="mp">${egp(p.effective_price)}</div></div>`).join('')}</div>` : '';
}
/* info pages */
function openPage(slug) {
  const g = state.pages[slug]; if (!g) return;
  $('#modal').classList.add('open');
  $('#modalBody').innerHTML = `<h2>${esc(g.title)}</h2><div class="pgbody">${esc(g.body)}</div>`;
}
function esc(s) { return (s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* cart */
function loadCart() { try { state.cart = JSON.parse(localStorage.getItem('sawqly_cart') || '{}'); } catch { state.cart = {}; } }
function saveCart() { localStorage.setItem('sawqly_cart', JSON.stringify(state.cart)); try { localStorage.setItem('vx_cart_ts', Date.now()); } catch (e) {} renderCart(); }
function pick(id, pre) {
  pre = pre || '';
  const p = state.products.find(x => x.id === id); if (!p) return null;
  const sz = document.getElementById(pre + 'sz-' + id), cl = document.getElementById(pre + 'cl-' + id);
  const size = sz ? sz.value : '', color = cl ? cl.value : '';
  if ((p.sizes || []).length && !size) { toast('اختر المقاس أولًا'); return null; }
  if ((p.colors || []).length && !color) { toast('اختر اللون أولًا'); return null; }
  return [id, size, color].filter((x, i) => i === 0 || x).join('|') + (size || color ? '' : '');
}
function keyOf(id, size, color) { return size || color ? `${id}|${size || ''}|${color || ''}` : id; }
function pickKey(id, pre) { pre = pre || ''; const p = pick(id, pre); if (p === null) return null; const sz = document.getElementById(pre + 'sz-' + id), cl = document.getElementById(pre + 'cl-' + id); return keyOf(id, sz ? sz.value : '', cl ? cl.value : ''); }
function stockBadge(p) { if (p.stock == null) return ''; const n = Number(p.stock); return n <= 0 ? '<span class="stk out">نفدت الكمية</span>' : (n <= 5 ? `<span class="stk low">متبقي ${n} فقط</span>` : ''); }
function soldOut(p) { return p && p.stock != null && Number(p.stock) <= 0; }
function inCartQty(id) { return Object.entries(state.cart).reduce((n, [k, q]) => n + (k.split('|')[0] === id ? q : 0), 0); }
function stockLimited(id) { const p = state.products.find(x => x.id === id); return p && p.stock != null && inCartQty(id) >= Number(p.stock); }
function addCart(id, pre) { const k = pickKey(id, pre); if (!k) return; if (stockLimited(id)) { toast('الكمية المتاحة من المنتج دي خلصت'); return; } closeModal(); state.cart[k] = (state.cart[k] || 0) + 1; saveCart(); toast('تمت الإضافة للسلة ✓'); openDrawer(); }
function buyNow(id, pre) { const k = pickKey(id, pre); if (!k) return; state.cart = { [k]: 1 }; saveCart(); openCheckout(); }
function setQtyK(enc, q) { const k = decodeURIComponent(enc); if (q > (state.cart[k] || 0) && stockLimited(k.split('|')[0])) { toast('الكمية المتاحة من المنتج دي خلصت'); return; } if (q <= 0) delete state.cart[k]; else state.cart[k] = q; saveCart(); }
function cartItems() {
  return Object.entries(state.cart).map(([key, qty]) => {
    const [id, size, color] = key.split('|');
    return { key, p: state.products.find(x => x.id === id), qty, size: size || '', color: color || '' };
  }).filter(x => x.p);
}
function lineTotal(p, qty) {
  let n = p.effective_price * qty;
  if (p.bundle_qty && p.bundle_price && qty >= p.bundle_qty) {
    const b = Math.floor(qty / p.bundle_qty) * Number(p.bundle_price) + (qty % p.bundle_qty) * p.effective_price;
    if (b < n) n = b;
  }
  return Math.round(n * 100) / 100;
}
function bundleHtml(p) { return p.bundle_qty && p.bundle_price ? `<span class="bundle">🎁 اشترِ ${p.bundle_qty} بـ ${egp(Number(p.bundle_price))}</span>` : ''; }
function cartTotal() { return cartItems().reduce((s, x) => s + lineTotal(x.p, x.qty), 0); }
function grand() { return Math.max(0, cartTotal() - state.quote.discount + state.quote.shipping); }
function waOrder(id, pre) {
  pre = pre || '';
  const p = state.products.find(x => x.id === id); if (!p || !state.wa.length) return;
  const sz = document.getElementById(pre + 'sz-' + id), cl = document.getElementById(pre + 'cl-' + id);
  if (sz && !sz.value) { toast('اختر المقاس أولًا'); return; }
  if (cl && !cl.value) { toast('اختر اللون أولًا'); return; }
  const txt = `أريد طلب: ${p.name}${sz ? ' - المقاس: ' + sz.value : ''}${cl ? ' - اللون: ' + cl.value : ''} - السعر: ${egp(p.effective_price)}`;
  window.open(`https://wa.me/${state.wa[0].number.replace(/[^\d]/g, '')}?text=${encodeURIComponent(txt)}`, '_blank');
}

function renderCart() {
  const items = cartItems();
  $('#cartCount').textContent = items.reduce((s, x) => s + x.qty, 0);
  $('#cartTotal').textContent = egp(cartTotal());
  renderSuggest();
  $('#citems').innerHTML = items.length ? items.map(({ key, p, qty, size, color }) => { const k = encodeURIComponent(key); return `
    <div class="citem">
      <div class="th">${p.image_url ? `<img src="${p.image_url}">` : '🛍️'}</div>
      <div class="inf"><div class="nm">${esc(p.name)}</div>${size || color ? `<div class="muted2">${[size && 'مقاس ' + esc(size), color && 'لون ' + esc(color)].filter(Boolean).join(' · ')}</div>` : ''}<div class="pr">${egp(lineTotal(p, qty))}${qty > 1 ? ` <span class="muted2">(${qty} قطع)</span>` : ''}</div></div>
      <div class="qty">
        <button onclick="setQtyK('${k}',${qty + 1})">+</button><b>${qty}</b>
        <button onclick="setQtyK('${k}',${qty - 1})">−</button>
        <button class="rm" onclick="setQtyK('${k}',0)">🗑</button>
      </div>
    </div>`; }).join('') : '<div class="empty">السلة فارغة</div>';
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
    <label style="display:flex;gap:8px;align-items:flex-start;font-size:.85rem;margin:6px 0"><input type="checkbox" id="bmk" style="width:auto;margin-top:4px"> <span>أوافق إنكم تبعتولي عروض Vexora على واتساب (اختياري، تقدر ترفض في أي وقت)</span></label>
    <label style="font-weight:800;font-size:.9rem">كوبون خصم (اختياري):</label>
    <div class="cprow"><input id="coupon" placeholder="اكتب كود الخصم" style="direction:ltr;text-align:right"><button type="button" class="cp" id="applyCoupon">تطبيق</button></div>
    <div class="sumbox" id="sumBox"></div>
    <label style="font-weight:800;font-size:.9rem">طريقة الدفع:</label>
    <div class="paychoice">
      <label class="pc on" id="pcCod"><input type="radio" name="pm" value="cod" checked> 💵 الدفع عند الاستلام</label>
      <label class="pc" id="pcOn"><input type="radio" name="pm" value="online"> 📲 الدفع أونلاين (تحويل)</label>
    </div>
    <div class="notice" id="codNote">هتدفع <b class="grandv">${egp(cartTotal())}</b> كاش للمندوب عند استلام الطلب.</div>
    <div id="onlineBox" style="display:none">
    <label style="font-weight:800;font-size:.9rem">حوّل إجمالي الطلب <b class="grandv" style="color:var(--coral-d)">${egp(cartTotal())}</b> على أي رقم من:</label>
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
  state.quote = { discount: 0, shipping: 0, code: null };
  $('#applyCoupon').onclick = () => refreshSummary(true);
  refreshSummary(false);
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
async function refreshSummary(showMsg) {
  const sub = cartTotal(), code = ($('#coupon') && $('#coupon').value.trim()) || '';
  const { data } = await sb.rpc('calc_pricing', { p_subtotal: sub, p_code: code || null });
  const r = (data && data[0]) || { discount: 0, shipping: 0, code: null };
  state.quote = { discount: Number(r.discount), shipping: Number(r.shipping), code: r.code };
  if (showMsg && code) toast(r.code ? 'تم تطبيق الكوبون ✓' : 'الكوبون غير صالح أو الحد الأدنى للطلب غير مكتمل');
  const fm = state.settings.free_shipping_min;
  const shipTxt = state.quote.shipping > 0 ? egp(state.quote.shipping) : (Number(state.settings.shipping_fee) > 0 ? 'مجاني ✓' : 'مجاني');
  $('#sumBox').innerHTML = `<div><span>المنتجات</span><b>${egp(sub)}</b></div>` +
    (state.quote.discount > 0 ? `<div><span>خصم الكوبون</span><b style="color:#1a7f37">− ${egp(state.quote.discount)}</b></div>` : '') +
    `<div><span>الشحن</span><b>${shipTxt}</b></div>` +
    (Number(state.settings.min_order || 0) > 0 ? `<div class="muted2">الحد الأدنى للطلب ${egp(state.settings.min_order)}</div>` : '') +
    (fm != null && state.quote.shipping > 0 ? `<div class="muted2">شحن مجاني للطلبات من ${egp(fm)}</div>` : '') +
    `<div class="tot"><span>الإجمالي</span><b>${egp(grand())}</b></div>`;
  document.querySelectorAll('.grandv').forEach(el => el.textContent = egp(grand()));
}
function copyNum(btn, num) {
  navigator.clipboard.writeText(num).then(() => {
    btn.textContent = 'تم النسخ ✓'; btn.classList.add('done');
    setTimeout(() => { btn.textContent = 'نسخ'; btn.classList.remove('done'); }, 1800);
  });
}
function closeModal() { $('#modal').classList.remove('open'); renderRecent(); }
function renderRecent() {
  const el = $('#recent'); if (!el) return;
  let ids = []; try { ids = JSON.parse(localStorage.getItem('vx_recent') || '[]'); } catch (e) {}
  const ps = ids.map(i => state.products.find(p => p.id === i)).filter(Boolean).slice(0, 8);
  el.innerHTML = ps.length && state.cat === 'all' && !state.q && !state.onlyFavs ? `<h2 class="sec">👀 شاهدت مؤخرًا</h2><div class="hrow">${ps.map(mini).join('')}</div>` : '';
}

async function submitOrder() {
  const name = $('#bname').value.trim(), phone = $('#bphone').value.trim();
  const gov = $('#bgov').value.trim(), area = $('#barea').value.trim(), street = $('#bstreet').value.trim(),
        building = $('#bbuilding').value.trim(), landmark = $('#blandmark').value.trim();
  const mo = Number(state.settings.min_order || 0); if (mo > 0 && cartTotal() - state.quote.discount < mo) { toast('الحد الأدنى للطلب ' + egp(mo)); return; }
  try { const { data: fr } = await sb.from('products_public').select('id,name,stock'); const bad = [];
    (fr || []).forEach(p => { if (p.stock != null && state.cart && inCartQty(p.id) > Number(p.stock)) bad.push(p.name + (Number(p.stock) > 0 ? ' (المتاح ' + p.stock + ')' : ' (نفد)')); });
    if (bad.length) { toast('الكمية غير متاحة: ' + bad.join('، ')); return; } } catch (e) {}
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
    const { error: oErr } = await sb.from('orders').insert({ id: orderId, buyer_name: name, buyer_phone: phone, proof_url: proofUrl, payment_method: pm, coupon_code: state.quote.code, address_gov: gov, address_area: area, address_street: street, address_building: building, address_landmark: landmark, marketing_optin: !!(document.querySelector('#bmk') && document.querySelector('#bmk').checked) });
    if (oErr) throw oErr;
    const items = cartItems().map(({ p, qty, size, color }) => ({ order_id: orderId, product_id: p.id, qty, size: size || null, color: color || null }));
    const { error: iErr } = await sb.from('order_items').insert(items);
    if (iErr) throw iErr;
    state.cart = {}; saveCart();
    $('#modalBody').innerHTML = `
      <div class="success"><div class="big">✅</div><h2>تم استلام طلبك!</h2>
      <p>${pm === 'cod' ? 'هيتواصل معاك فريقنا لتأكيد الطلب، وتدفع كاش عند الاستلام.' : 'سيراجع المشرفون إثبات التحويل وسيتم تأكيد طلبك.'} رقم الطلب:<br><b style="direction:ltr;font-size:1.3rem">${orderId.slice(0, 8)}</b><br><span class="muted2">احتفظ بالرقم لمتابعة حالة طلبك من زر «تتبع طلبك».</span></p>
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

$('#search').addEventListener('input', e => { state.q = e.target.value; renderHome(); renderGrid(); });
$('#cartBtn').onclick = openDrawer;
$('#closeDrawer').onclick = closeDrawer;
$('#overlay').onclick = closeDrawer;
$('#closeModal').onclick = closeModal;
$('#checkoutBtn').onclick = openCheckout;
const ST = [['new', 'تم استلام طلبك'], ['prepared', 'قيد التجهيز'], ['shipping', 'في الطريق إليك'], ['delivered', 'تم التسليم']];
function openTrack() {
  $('#modal').classList.add('open');
  $('#modalBody').innerHTML = `<h2>📦 تتبع طلبك</h2>
    <div class="f"><label>رقم الطلب</label><input id="tcode" placeholder="مثال: f48d7a83" style="direction:ltr;text-align:right"></div>
    <button class="submit" id="tgo">تتبع</button><div id="tres"></div>`;
  $('#tgo').onclick = async () => {
    const code = $('#tcode').value.trim();
    if (code.length < 8) { $('#tres').innerHTML = '<div class="notice">اكتب رقم الطلب كامل (8 حروف وأرقام).</div>'; return; }
    const { data } = await sb.rpc('track_order', { p_code: code });
    if (!data || !data.length) { $('#tres').innerHTML = '<div class="notice">مفيش طلب بالرقم ده. تأكد من الرقم وحاول تاني.</div>'; return; }
    const o = data[0], idx = Math.max(0, ST.findIndex(s => s[0] === o.status));
    $('#tres').innerHTML = `<div class="steps">${ST.map((s, i) => `<div class="stp${i <= idx ? ' on' : ''}"><i>${i <= idx ? '✓' : i + 1}</i>${s[1]}</div>`).join('')}</div>
      <div class="muted2" style="text-align:center;margin-top:8px">تاريخ الطلب: ${new Date(o.created_at).toLocaleDateString('ar-EG')} · الإجمالي: ${egp(o.total)}</div>`;
  };
}
document.querySelectorAll('.trackBtn').forEach(b => b.onclick = openTrack);
document.querySelectorAll('[data-page]').forEach(b => b.onclick = () => openPage(b.dataset.page));

load();

/* install app prompt */
(function () {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const bar = document.getElementById('installBar');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;
  let dp = null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  bar.style.display = '';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; });
  addEventListener('appinstalled', () => { localStorage.setItem('vex_installed', '1'); bar.style.display = 'none'; toast('تم تثبيت التطبيق ✓'); });
  document.getElementById('installBtn').onclick = async () => {
    if (dp) { dp.prompt(); await dp.userChoice; dp = null; return; }
    $('#modal').classList.add('open');
    $('#modalBody').innerHTML = `<h2>📲 تثبيت التطبيق</h2><ol style="padding-right:20px;line-height:2">` + (ios
      ? `<li>افتح المتجر في <b>Safari</b>.</li><li>اضغط زر المشاركة ⬆️.</li><li>اختر <b>إضافة إلى الشاشة الرئيسية</b>.</li>`
      : `<li>افتح المتجر في متصفح <b>Chrome</b>.</li><li>اضغط ⋮ (القائمة) فوق.</li><li>اختر <b>تثبيت التطبيق</b> أو <b>إضافة إلى الشاشة الرئيسية</b>.</li>`) + `</ol><button class="submit" onclick="closeModal()">تمام</button>`;
  };
})();

/* sort + price filter */
function applySort(list) {
  const mn = parseFloat($('#pmin').value), mx = parseFloat($('#pmax').value), s = $('#sortSel').value;
  const pr = p => Number(p.effective_price != null ? p.effective_price : p.price);
  let l = list.filter(p => (isNaN(mn) || pr(p) >= mn) && (isNaN(mx) || pr(p) <= mx));
  if (s === 'new') l.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  else if (s === 'pa') l.sort((a, b) => pr(a) - pr(b));
  else if (s === 'pd') l.sort((a, b) => pr(b) - pr(a));
  else if (s === 'rt') { const r = p => (state.ratings[p.id] ? Number(state.ratings[p.id].avg_rating) : 0), c = p => (state.ratings[p.id] ? Number(state.ratings[p.id].cnt || 0) : 0); l.sort((a, b) => r(b) - r(a) || c(b) - c(a)); }
  return l;
}
['#sortSel', '#pmin', '#pmax'].forEach(s => $(s).addEventListener('input', () => renderGrid()));
/* dark mode */
function setTheme(d) { document.body.classList.toggle('dark', d); $('#themeBtn').textContent = d ? '☀️' : '🌙'; try { localStorage.setItem('vx_theme', d ? 'dark' : 'light'); } catch (e) {} const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = d ? '#2f1060' : '#5b2a9e'; }
$('#themeBtn').onclick = () => setTheme(!document.body.classList.contains('dark'));
$('#themeBtn').textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
/* ask / notify */
function openInquiry(id, kind) {
  const p = state.products.find(x => x.id === id); if (!p) return;
  $('#modalBody').innerHTML = `<div class="fm"><h2>${kind === 'ask' ? '💬 اسأل عن' : '🔔 نبّهني لما يتوفر'} ${esc(p.name)}</h2>
    <p class="muted2" style="font-size:.85rem">${kind === 'ask' ? 'اكتب سؤالك وهنرد عليك على رقمك.' : 'سيب رقمك وهنكلمك أول ما المنتج يتوفر.'}</p>
    <label>الاسم</label><input id="iqn" maxlength="80">
    <label>رقم الموبايل</label><input id="iqp" type="tel" inputmode="tel" maxlength="20" style="direction:ltr;text-align:right" placeholder="01xxxxxxxxx">
    ${kind === 'ask' ? '<label>سؤالك</label><textarea id="iqm" rows="3" maxlength="500"></textarea>' : ''}
    <button class="submit" id="iqs" style="margin-top:14px">إرسال</button></div>`;
  $('#iqs').onclick = async () => {
    const name = $('#iqn').value.trim(), phone = $('#iqp').value.trim(), message = kind === 'ask' ? $('#iqm').value.trim() : '';
    if (!name) { toast('اكتب اسمك'); return; }
    if (!/^\+?[0-9\s-]{8,16}$/.test(phone)) { toast('اكتب رقم موبايل صحيح'); return; }
    if (kind === 'ask' && !message) { toast('اكتب سؤالك'); return; }
    $('#iqs').disabled = true;
    const { error } = await sb.from('inquiries').insert({ product_id: p.id, product_name: p.name, kind, name, phone, message: message || null });
    if (error) { console.error(error); toast('حدث خطأ، حاول مرة أخرى'); $('#iqs').disabled = false; return; }
    $('#modalBody').innerHTML = `<div class="success"><div class="big">✅</div><h2>وصلت رسالتك</h2><p>هنتواصل معاك على الرقم اللي كتبته.</p><button class="submit" onclick="closeModal()">تم</button></div>`;
  };
}

/* ticker + share */
function renderTicker() { const t = (state.settings.ticker_text || '').trim(), el = $('#ticker'); if (!el) return; el.style.display = t ? '' : 'none'; if (t) el.innerHTML = '<div class="tk"><span>' + esc(t) + '</span></div>'; }
function shareStore(kind) {
  const url = location.origin + location.pathname.replace(/[^/]*$/, ''), msg = 'شوف متجر Vexora 💜 منتجات حلوة وتوصيل لحد البيت: ' + url;
  if (kind === 'wa') window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  else if (kind === 'fb') window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), '_blank', 'noopener');
  else if (navigator.share) navigator.share({ title: 'Vexora', text: msg, url }).catch(() => {});
}
 

function shrinkImg(file) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(new Error('img')), 'image/jpeg', 0.8); };
    img.onerror = () => rej(new Error('img')); img.src = u;
  });
}
/* tracking deep link: ?track=<order number> */
(function () { const t = new URLSearchParams(location.search).get('track'); if (t) setTimeout(() => { openTrack(); $('#tcode').value = t.trim(); $('#tgo').click(); }, 1200); })();

/* abandoned cart reminder: shown when a customer comes back with items still in the cart */
(function () {
  const go = () => {
    try {
      const n = Object.values(state.cart || {}).reduce((s, q) => s + q, 0), ts = +localStorage.getItem('vx_cart_ts') || 0;
      if (!n || Date.now() - ts < 20 * 60000 || sessionStorage.getItem('vx_rem')) return;
      sessionStorage.setItem('vx_rem', '1');
      const el = document.createElement('div'); el.className = 'remind';
      el.innerHTML = `<span>🛒 لسه عندك ${n} منتج في السلة. كمّل طلبك!</span><button id="remGo">افتح السلة</button><button id="remX" aria-label="إغلاق">✕</button>`;
      document.body.appendChild(el);
      $('#remGo').onclick = () => { el.remove(); $('#cartBtn').click(); };
      $('#remX').onclick = () => el.remove();
    } catch (e) {}
  };
  const t = setInterval(() => { if (state.products && state.products.length) { clearInterval(t); setTimeout(go, 800); } }, 400);
  setTimeout(() => clearInterval(t), 15000);
})();
