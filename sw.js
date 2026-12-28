var GHPATH = '/pass-to-the-left';
var APP_PREFIX = 'pl_';
var VERSION = 'v_4';
var URLS = [
    `${GHPATH}/`,
    `${GHPATH}/index.html`,
    `${GHPATH}/manifest.webmanifest`,

    // Fonts
    `${GHPATH}/fonts/annie-use-your-telescope.woff2`,
    `${GHPATH}/fonts/OFL.txt`,

    // Stylesheets
    `${GHPATH}/css/styles.css`,
    `${GHPATH}/css/jquery-ui.min.css`,

    // Sound effects
    `${GHPATH}/audio/start.wav`,
    `${GHPATH}/audio/serve.wav`,
    `${GHPATH}/audio/success.wav`,
    `${GHPATH}/audio/round-complete.wav`,
    `${GHPATH}/audio/game-over.wav`,

    // JavaScript
    `${GHPATH}/js/jquery-4.0.0.min.js`,
    `${GHPATH}/js/jquery.mobile-events.min.js`,
    `${GHPATH}/js/jquery-ui.min.js`,
    `${GHPATH}/js/app.js`,

    // Game graphics
    `${GHPATH}/img/icon.png`,
    `${GHPATH}/img/lose-image.png`,
    `${GHPATH}/img/win-image.png`,
    `${GHPATH}/img/final-image.png`,
    `${GHPATH}/img/chef.gif`,
    `${GHPATH}/img/chef-drop.gif`,
    `${GHPATH}/img/200.gif`,
    `${GHPATH}/img/Pizza_top.png`,
    `${GHPATH}/img/Pizza_banner.jpg`
];

var CACHE_NAME = APP_PREFIX + VERSION;
self.addEventListener('fetch', function(e){
    if(e.request.method !== 'GET') return;
    var url = new URL(e.request.url);
    if(url.pathname === GHPATH + '/img/chef-drop.gif'){
        url.searchParams.delete('t');
    }
    var cacheKey = url.href;
    e.respondWith(
        fetch(e.request, { cache: 'no-cache' })
        .then(response => {
            if (response.ok) {
                const copy = response.clone();

                caches.open(CACHE_NAME)
                .then(cache => cache.put(cacheKey, copy))
                .catch(console.error);
            }

            return response;
        })
        .catch(async() => {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(cacheKey);

            return cached || Response.error();
        })
    );
});

self.addEventListener('install', function(e){
    e.waitUntil(
        caches.open(CACHE_NAME).then(function (cache){
            console.log('Installing cache: ' + CACHE_NAME);
            return cache.addAll(URLS);
        })
    );
});

self.addEventListener('activate', function(e){
    e.waitUntil(
        caches.keys().then(function(keyList){
            return Promise.all(keyList.map(function(key){
                if(key.indexOf(APP_PREFIX) === 0 && key !== CACHE_NAME){
                    return caches.delete(key);
                }
            }));
        })
    );
});