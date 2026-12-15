// Opens instantly from the saved copy, and refreshes it in the background.
// If the network answers within ~1.2 s the fresh page is used, otherwise the saved one (never waits on a slow connection).
const C="northcoast-15dec-b";
const FILES=["./","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
const PAGE=new URL("./",self.location).href;
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(FILES.map(f=>c.add(f).catch(()=>{})))))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);
if(r.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/db/"))return;
const key=r.mode==="navigate"?PAGE:r;
e.respondWith((async()=>{
const net=fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(key,cp))}return res});
e.waitUntil(net.catch(()=>{}));
const cached=await caches.match(key,{ignoreSearch:true});
if(!cached)return net;
const use=net.then(res=>res.ok?res:cached).catch(()=>cached);
const late=new Promise(res=>setTimeout(()=>res(cached),1200));
return Promise.race([use,late])})())});
