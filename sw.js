var GHPATH = '/pass-to-the-left';
var APP_PREFIX = 'pl_';
var VERSION = 'v_0';
var URLS = [
    `${GHPATH}/`,
    `${GHPATH}/index.html`,
    `${GHPATH}/css/styles.css`,
    `${GHPATH}/img/icon.png`,
    `${GHPATH}/js/app.js`
]

var CACHE_NAME = APP_PREFIX + VERSION
self.addEventListener('fetch', function(e){
    console.log('Fetch request : ' + e.request.url);
    e.respondWith(
        fetch(e.request, { cache: 'no-cache' })
        .then(response => {
            if (response.ok) {
                const copy = response.clone();

                caches.open(CACHE_NAME)
                .then(cache => cache.put(e.request, copy))
                .catch(console.error);
            }

            return response;
        })
        .catch(async() => {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(e.request);

            return cached || Response.error();
        })
    )
})

self.addEventListener('install', function(e){
    e.waitUntil(
        caches.open(CACHE_NAME).then(function (cache){
            console.log('Installing cache: ' + CACHE_NAME);
            return cache.addAll(URLS)
        })
    )
})

self.addEventListener('activate', function(e){
    e.waitUntil(
        caches.keys().then(function(keyList){
            var cacheWhitelist = keyList.filter(function (key){
                return key.indexOf(APP_PREFIX)
            })
            cacheWhitelist.push(CACHE_NAME);
            return Promise.all(keyList.map(function (key, i){
                if (cacheWhitelist.indexOf(key) === -1){
                    console.log('Deleting cache: ' + keyList[i] );
                    return caches.delete(keyList[i])
                }
            }))
        })
    )
})