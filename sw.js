/* K-LOG (K-TECK) 서비스워커 · © 2026 K-TECK. All rights reserved.
   본 서비스의 화면·코드·데이터 구조의 무단 복제, 재배포, 역설계를 금지합니다.
   - 기본: 네트워크 우선(항상 최신 index.html 시도) + 성공 응답을 캐시에 갱신
   - 오프라인: 캐시에 저장된 정적 자산으로 폴백
   - 업데이트: 아래 VERSION을 올려 배포하면 이전 캐시가 자동 삭제됩니다. */
const VERSION = 'v29';
const CACHE = 'kteck-measure-' + VERSION;
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './lib/xlsx.full.min.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/favicon-64.png',
  './badge-96.png'
];

self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE).then(function(cache){
      return cache.addAll(CORE);
    }).then(function(){
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){
        return k.indexOf('kteck-measure-') === 0 && k !== CACHE;
      }).map(function(k){ return caches.delete(k); }));
    }).then(function(){
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function(event){
  if(event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function(event){
  var req = event.request;
  if(req.method !== 'GET') return;
  var url;
  try{ url = new URL(req.url); }catch(e){ return; }
  if(url.origin !== self.location.origin) return;  /* 외부 요청은 가로채지 않음 */

  event.respondWith(
    fetch(req).then(function(res){
      if(res && res.status === 200 && res.type === 'basic'){
        var copy = res.clone();
        caches.open(CACHE).then(function(cache){ cache.put(req, copy); });
      }
      return res;
    }).catch(function(){
      return caches.match(req).then(function(cached){
        if(cached) return cached;
        if(req.mode === 'navigate'){
          return caches.match('./index.html').then(function(fallback){
            return fallback || new Response('오프라인 상태입니다.', {
              status: 503,
              headers: {'Content-Type': 'text/plain; charset=utf-8'}
            });
          });
        }
        return new Response('오프라인 상태입니다.', {
          status: 503,
          headers: {'Content-Type': 'text/plain; charset=utf-8'}
        });
      });
    })
  );
});

/* v26 — 웹 푸시알림: 알림 표시 */
self.addEventListener('push', function(event){
  var data = {};
  try{
    if(event.data){
      try{ data = event.data.json(); }catch(e){ data = { title: 'K-LOG 알림', body: event.data.text() }; }
    }
  }catch(e){}
  if(!data || typeof data !== 'object') data = {};
  var title = data.title || 'K-LOG 알림';
  /* v26 — 상태바 작은 아이콘: 투명 배경 흰색 K 배지(알파 마스크). scope 기준 절대 URL로 안전하게 해석 */
  var badgeUrl = './badge-96.png';
  try{ badgeUrl = new URL('./badge-96.png', self.registration.scope).href; }catch(e){}
  var opts = {
    body: data.body || '',
    icon: './icons/icon-192.png',
    badge: badgeUrl,
    tag: data.tag || ('klog-' + (data.type || 'notice')),
    renotify: false,
    data: { url: data.url || './', type: data.type || '', id: data.id || '' }
  };
  event.waitUntil(self.registration.showNotification(title, opts));
});

/* v25 — 웹 푸시알림: 클릭하면 앱을 열고 해당 탭으로 이동 */
self.addEventListener('notificationclick', function(event){
  event.notification.close();
  var nd = (event.notification && event.notification.data) || {};
  var target = nd.url || './';
  event.waitUntil((async function(){
    var list = [];
    try{ list = await clients.matchAll({ type: 'window', includeUncontrolled: true }); }catch(e){}
    for(var i = 0; i < list.length; i++){
      var c = list[i];
      try{
        if('focus' in c){
          var tab = '';
          try{ tab = new URL(target, self.location.origin).searchParams.get('tab') || ''; }catch(e){}
          try{ c.postMessage({ type: 'klog-push-open', tab: tab }); }catch(e){}
          return c.focus();
        }
      }catch(e){}
    }
    if(clients.openWindow) return clients.openWindow(target);
  })());
});
