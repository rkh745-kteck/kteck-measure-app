/* K-LOG (K-TECK) 서비스워커
   - 기본: 네트워크 우선(항상 최신 index.html 시도) + 성공 응답을 캐시에 갱신
   - 오프라인: 캐시에 저장된 정적 자산으로 폴백
   - 업데이트: 아래 VERSION을 올려 배포하면 이전 캐시가 자동 삭제됩니다. */
const VERSION = 'v24';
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
  './icons/favicon-64.png'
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
