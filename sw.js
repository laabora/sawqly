// network-first: never serve stale products/prices
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).catch(()=>new Response('لا يوجد اتصال بالإنترنت',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Vexora', { body: d.body || '', icon: 'assets/icon-192.png', badge: 'assets/favicon-64.png', tag: 'new-order', renotify: true, data: { url: 'admin.html' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => { for (const c of l) if (c.url.includes('admin')) return c.focus(); return clients.openWindow('admin.html'); }));
});
