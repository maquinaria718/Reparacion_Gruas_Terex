const CACHE='gruas-terex-v47';
const FILES=['./','./index.html','./config.js','./data.js','./manifest.json','./icono-rmi5-192.png','./icono-rmi5-512.png',
 './fonts/lato-400.woff2','./fonts/lato-700.woff2','./fonts/lato-900.woff2',
 './img/cima.jpg','./img/atardecer.jpg','./img/cumbre.jpg','./img/logo.png','./img/logo-blanco.png','./img/ruta.png','./img/estrella.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request)))});
