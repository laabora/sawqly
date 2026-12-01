/* Vexora store: Arabic (default) / English UI toggle. Product names and admin-written text stay as entered. */
(function () {
  const D = {
    'تأكد أن المبلغ المحوَّل مطابق للإجمالي المعروض شاملًا أي خصم. الطلب لن يُعتمد بدون إثبات التحويل.': 'Make sure the transferred amount matches the total shown, including any discount. The order is not approved without proof of transfer.',
    'متجر إلكتروني: ملابس، أدوات منزلية، أدوات طبية وأكثر. اطلب أونلاين وادفع بالتحويل.': 'Online store: clothes, home items, medical supplies and more.',
    'ملابس، أدوات منزلية، أدوات طبية وأكثر — اطلب أونلاين بسهولة والدفع بالتحويل.': 'Clothes, home items, medical supplies and more. Order online easily and pay by transfer or cash on delivery.',
    'هيتواصل معاك فريقنا لتأكيد الطلب، وتدفع كاش عند الاستلام.': 'Our team will contact you to confirm the order. You pay cash on delivery.',
    'احتفظ بالرقم لمتابعة حالة طلبك من زر «تتبع طلبك».': 'Keep this number to follow your order with the "Track your order" button.',
    'سيراجع المشرفون إثبات التحويل وسيتم تأكيد طلبك.': 'We will review your proof of transfer and confirm your order.',
    'الكوبون غير صالح أو الحد الأدنى للطلب غير مكتمل': 'Invalid coupon or minimum order not reached',
    'مفيش طلب بالرقم ده. تأكد من الرقم وحاول تاني.': 'No order with this number. Check the number and try again.',
    'لا توجد نتائج مطابقة تمامًا — منتجات مشابهة:': 'No exact matches. Similar products:',
    'سيب رقمك وهنكلمك أول ما المنتج يتوفر.': 'Leave your number and we will call you as soon as the product is available.',
    'اكتب رقم الطلب كامل (8 حروف وأرقام).': 'Enter the full order number (8 characters).',
    'لسه ما ضفتش منتجات للمفضلة. اضغط على': 'You have no favorites yet. Tap',
    'هنتواصل معاك على الرقم اللي كتبته.': 'We will contact you on the number you entered.',
    'اكتب عنوان التسليم كاملًا بالتفصيل': 'Enter the full delivery address',
    'تواصل معنا على واتساب لأي استفسار': 'Contact us on WhatsApp for any question',
    'عنوان التسليم بالتفصيل (مطلوب):': 'Delivery address in detail (required):',
    'اكتب سؤالك وهنرد عليك على رقمك.': 'Write your question and we will reply on your number.',
    'سيتم إضافة أرقام التحويل قريبًا': 'Transfer numbers will be added soon',
    'المنتجات قادمة قريبًا بإذن الله': 'Products are coming soon',
    'صورة إثبات التحويل (سكرين شوت)': 'Proof of transfer (screenshot)',
    'كل اللي تحتاجه في مكان واحد': 'Everything you need in one place',
    'العمارة / رقم المبنى والشقة': 'Building / apartment',
    'المنطقة / المدينة / المركز': 'Area / city',
    'لا توجد منتجات مطابقة لبحثك': 'No products match your search',
    'لا توجد منتجات هنا حاليًا': 'No products here right now',
    'إضافة إلى الشاشة الرئيسية': 'Add to home screen',
    'رأيك في المنتج (اختياري)': 'Your opinion (optional)',
    'ارفع صورة إثبات التحويل': 'Upload the proof of transfer',
    'قيّمت المنتج ده قبل كده': 'You already rated this product',
    'مثال: بجوار مسجد النور': 'e.g. next to the mosque',
    'حدث خطأ، حاول مرة أخرى': 'Something went wrong, try again',
    'رقم الموبايل (اختياري)': 'Mobile number (optional)',
    'الدفع أونلاين (تحويل)': 'Pay online (transfer)',
    'لا توجد تقييمات بعد.': 'No reviews yet.',
    'اكتب رقم موبايل صحيح': 'Enter a valid mobile number',
    'شحن مجاني للطلبات من': 'Free shipping for orders over',
    'كوبون خصم (اختياري):': 'Discount coupon (optional):',
    'اضغط لاختيار الصورة': 'Tap to choose the image',
    'جاري إرسال الطلب...': 'Sending your order...',
    'تم نسخ رابط المنتج': 'Product link copied',
    'تعذر إرسال التقييم': 'Could not send the review',
    'الدفع عند الاستلام': 'Cash on delivery',
    'حوّل إجمالي الطلب': 'Transfer the order total',
    'تمت الإضافة للسلة': 'Added to cart',
    'اختر المقاس أولًا': 'Choose the size first',
    'اختر اللون أولًا': 'Choose the color first',
    'أقرب علامة مميزة': 'Nearest landmark',
    'شكرًا على تقييمك': 'Thanks for your review',
    'تم تطبيق الكوبون': 'Coupon applied',
    'نبّهني لما يتوفر': 'Notify me when available',
    'كن أول من يقيّم': 'Be the first to rate',
    'ابحث عن منتج...': 'Search for a product...',
    'اختر عدد النجوم': 'Choose the stars',
    'اكتب اسمك أولًا': 'Enter your name first',
    'سياسة الاسترجاع': 'Return policy',
    'تم استلام طلبك!': 'Order received!',
    'جاري التحميل...': 'Loading...',
    'مثال: كفر الشيخ': 'e.g. Kafr El Sheikh',
    'رابط تحميل متجر': 'Download the store:',
    'اطلب عبر واتساب': 'Order via WhatsApp',
    'في الطريق إليك': 'On the way',
    'الأعلى تقييمًا': 'Top rated',
    'قد يعجبك أيضًا': 'You may also like',
    'اكتب كود الخصم': 'Enter the coupon code',
    'اسأل عن المنتج': 'Ask about this product',
    'تثبيت التطبيق': 'Install the app',
    'الأكثر مبيعًا': 'Best sellers',
    'مشاركة المنتج': 'Share product',
    'إرسال التقييم': 'Submit review',
    'الأعلى سعرًا': 'Highest price',
    'رقم الموبايل': 'Mobile number',
    'تسوق أونلاين': 'Shop online',
    'طريقة الدفع:': 'Payment method:',
    'إتمام الشراء': 'Checkout',
    'الوضع الليلي': 'Dark mode',
    'قيد التجهيز': 'Preparing',
    'اسمك الكامل': 'Your full name',
    'تأكيد الطلب': 'Confirm order',
    'الأقل سعرًا': 'Lowest price',
    'كل المنتجات': 'All products',
    'اختر المقاس': 'Choose size',
    'إتمام الطلب': 'Checkout',
    'وصلت رسالتك': 'Message received',
    'السلة فارغة': 'Your cart is empty',
    'خصم الكوبون': 'Coupon discount',
    'اشترِ الآن': 'Buy now',
    'تم التسليم': 'Delivered',
    'اختر اللون': 'Choose color',
    'اكتب سؤالك': 'Write your question',
    'اسم الشارع': 'Street name',
    'أضف تقييمك': 'Add your review',
    'وصل حديثًا': 'New arrivals',
    'سلة التسوق': 'Shopping cart',
    'تتبع طلبك': 'Track your order',
    'رقم الطلب': 'Order number',
    'أضف للسلة': 'Add to cart',
    'أريد طلب': 'I want to order',
    'اسأل عن': 'Ask about',
    'الافتراضي': 'Default',
    'شاهدت مؤخرًا': 'Recently viewed',
    'شارك المتجر': 'Share the store',
    'ينتهي العرض بعد': 'Offer ends in',
    'انتهى العرض': 'Offer ended',
    'ترتيب': 'Sort',
    'الإجمالي': 'Total',
    'تقييمات': 'reviews',
    'المحافظة': 'Governorate',
    'المنتجات': 'Items',
    'المفضلة': 'Favorites',
    'المقاس': 'Size',
    'اللون': 'Color',
    'تقييم': 'reviews',
    'السعر': 'Price',
    'الأحدث': 'Newest',
    'من نحن': 'About us',
    'الاسم': 'Name',
    'الشحن': 'Shipping',
    'سؤالك': 'Your question',
    'مجاني': 'Free',
    'إرسال': 'Send',
    'تثبيت': 'Install',
    'اشترِ': 'Buy',
    'السلة': 'Cart',
    'اسمك': 'Your name',
    'الكل': 'All',
    'مقاس': 'size',
    'قطع': 'pcs',
    'قطعة': 'pcs',
    'اختر': 'Choose',
    'تمام': 'OK',
    'ج.م': 'EGP',
    'إلى': 'To',
    'خصم': 'Sale',
    'من': 'From',
    'بـ': 'for',
    'جديد': 'New',
    'تم': 'Done',
    'تم النسخ': 'Copied',
    'تتبع': 'Track',
    'تحميل': 'Download'
  };
  const keys = Object.keys(D).sort((a, b) => b.length - a.length);
  const AR = '\u0600-\u06FF';
  const re = new RegExp('(?<![' + AR + '])(' + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![' + AR + '])', 'g');
  const orig = new WeakMap(), origAttr = new WeakMap();
  let lang = 'ar', busy = false;
  const tr = s => s.replace(re, m => D[m]);
  function node(n) {
    if (n.nodeType === 3) {
      const t = n.nodeValue; if (!/[\u0600-\u06FF]/.test(t)) return;
      const out = tr(t); if (out !== t) { if (!orig.has(n)) orig.set(n, t); n.nodeValue = out; }
    } else if (n.nodeType === 1) {
      if (/^(SCRIPT|STYLE)$/.test(n.tagName) || n.hasAttribute('data-noi18n') || n.matches('h3,.desc,.pgbody,.mn,.tk,.rv,.cat,.pd h2,.sugt + .hrow .mn')) return;
      ['placeholder', 'aria-label', 'title'].forEach(a => { const v = n.getAttribute(a); if (v && /[\u0600-\u06FF]/.test(v)) { const o = tr(v); if (o !== v) { const m = origAttr.get(n) || {}; m[a] = m[a] || v; origAttr.set(n, m); n.setAttribute(a, o); } } });
      n.childNodes.forEach(node);
    }
  }
  function restore(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (orig.has(n)) { n.nodeValue = orig.get(n); orig.delete(n); }
    root.querySelectorAll('*').forEach(e => { const m = origAttr.get(e); if (m) { Object.keys(m).forEach(a => e.setAttribute(a, m[a])); origAttr.delete(e); } });
  }
  const mo = new MutationObserver(ms => { if (lang !== 'en' || busy) return; busy = true; ms.forEach(m => { m.addedNodes.forEach(node); if (m.type === 'characterData') node(m.target); }); busy = false; });
  function apply(l) {
    lang = l; const h = document.documentElement;
    try { localStorage.setItem('vx_lang', l); } catch (e) {}
    h.lang = l; h.dir = l === 'en' ? 'ltr' : 'rtl'; document.body.style.direction = l === 'en' ? 'ltr' : 'rtl';
    document.body.classList.toggle('en', l === 'en');
    if (l === 'en') { busy = true; node(document.body); busy = false; mo.observe(document.body, { childList: true, subtree: true, characterData: true }); }
    else { mo.disconnect(); restore(document.body); }
    const b = document.getElementById('langBtn'); if (b) b.textContent = l === 'en' ? 'ع' : 'EN';
  }
  window.vxLang = () => lang;
  window.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('langBtn');
    if (b) b.onclick = () => apply(lang === 'en' ? 'ar' : 'en');
    let l = 'ar'; try { l = localStorage.getItem('vx_lang') || 'ar'; } catch (e) {}
    if (l === 'en') setTimeout(() => apply('en'), 0);
  });
})();
