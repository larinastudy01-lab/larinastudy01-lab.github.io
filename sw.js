// Cache public static files only. Authenticated HTML, API responses and personal records are never stored.
const STATIC_CACHE='oneday-static-5.3.0';
const offlineUrl=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(STATIC_CACHE).then(cache=>cache.add(offlineUrl))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('oneday-static-')&&key!==STATIC_CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url),scope=new URL(self.registration.scope);
 if(request.method!=='GET'||url.origin!==scope.origin)return;
 if(request.mode==='navigate'){event.respondWith(fetch(request).catch(async()=>await caches.match(offlineUrl)||new Response('目前離線，請重新連線。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})));return;}
 // Vite content-hashed JS/CSS/images are immutable; no broad runtime/API caching.
 if(!url.search&&url.pathname.startsWith(scope.pathname+'assets/')&&/-[A-Za-z0-9_-]{8,}\.(?:js|css|webp|png|woff2)$/.test(url.pathname))event.respondWith((async()=>{const cache=await caches.open(STATIC_CACHE),hit=await cache.match(request);if(hit)return hit;const response=await fetch(request);if(response.ok&&response.type==='basic')await cache.put(request,response.clone());return response;})());
});
self.addEventListener('push', event => {
  let message;
  try { message = event.data?.json(); } catch { message = null; }
  const value = message && typeof message === 'object' ? message : {};
  const url = notificationUrl(value.url);
  event.waitUntil(self.registration.showNotification('OneDay · 待辦提醒', {
    body: typeof value.body === 'string' ? value.body.slice(0, 180) : '有一筆待辦需要你的留意。',
    icon: '/oneday-logo.webp',
    badge: '/favicon.svg',
    tag: typeof value.tag === 'string' ? value.tag.slice(0, 160) : 'oneday-reminder',
    data: { url },
  }));
});
function notificationUrl(value) {
  try {
    const url = new URL(value, self.location.origin);
    if (url.origin === self.location.origin && url.pathname === '/app/plans') return url.href;
  } catch { /* Use the private plans page for unrecognised payloads. */ }
  return new URL('/app/plans', self.location.origin).href;
}
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = notificationUrl(event.notification.data?.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const client = windows.find(item => new URL(item.url).origin === self.location.origin);
    if (client) {
      const navigated = await client.navigate(url);
      if (navigated) return navigated.focus();
    }
    return self.clients.openWindow(url);
  })());
});
