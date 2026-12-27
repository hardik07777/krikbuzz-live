const CACHE="krikbuzz-shell-v4";
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(["/","/stadium.jpg","/icon.svg","/icon-192.png","/icon-512.png","/manifest.webmanifest"]).then(async()=>{const html=await (await cache.match("/")).text();const assets=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1]);await cache.addAll(assets);})).then(()=>self.skipWaiting()));});
self.addEventListener("activate",event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("krikbuzz-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/")||url.pathname==="/ws")return;
  if(req.mode==="navigate"){
    event.respondWith(fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put("/",copy));}return response;}).catch(()=>caches.match("/",{ignoreVary:true})));return;
  }
  event.respondWith(caches.match(req,{ignoreVary:true}).then(hit=>hit||fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(req,copy));}return response;})));
});
self.addEventListener("push",event=>{
  let data={title:"Krikbuzz Live",body:"A wicket just fell.",url:"/"};
  try{data={...data,...event.data.json()};}catch{}
  event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:"/icon.svg",badge:"/icon.svg",tag:"wicket-"+(data.seq??Date.now()),data:{url:"/"}}));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{
    const existing=clients.find(client=>new URL(client.url).origin===self.location.origin);
    return existing?existing.focus():self.clients.openWindow("/");
  }));
});
