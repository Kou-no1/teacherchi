"use strict";
// Versioned, scope-isolated public assets only. No personal data or third-party responses.
const VERSION="2.12.0";
const PREFIX="teacherchi-shell:"+self.registration.scope+":";
const CACHE=PREFIX+VERSION;
const SCOPE=new URL(self.registration.scope);
const ASSETS=["./index.html","./guide.html","./manifest.webmanifest","./pwa.js","./character-art.js","./assets/characters/manifest.json","./icons/icon-192.png","./icons/icon-512.png"];
const ART_IDS=["jugyo","seito","gakkyu","ningen","team","anzen"];
const ART_URLS=new Set(ART_IDS.map(id=>new URL("./assets/characters/"+id+".webp",SCOPE).href));
const URLs=new Set(ASSETS.map(p=>new URL(p,SCOPE).href));
const INDEX=new URL("./index.html",SCOPE).href;
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([...URLs].map(url=>new Request(url,{cache:"reload"})));
 try{const response=await cache.match(new URL("./assets/characters/manifest.json",SCOPE).href),m=await response.json();if(m.enabled===true&&m.version===1&&Array.isArray(m.forms)){const art=m.forms.filter(f=>ART_IDS.includes(f.id)&&f.file===f.id+".webp"&&f.width===384&&f.height===384);await Promise.allSettled(art.map(async f=>{const u=new URL("./assets/characters/"+f.file,SCOPE).href,r=await fetch(new Request(u,{cache:"reload"}));if(r.ok&&r.headers.get("content-type")?.startsWith("image/webp"))await cache.put(u,r);}));}}catch{}})());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());
});
self.addEventListener("message",event=>{
 if(event.data?.type==="TEACHERCHI_APPLY_UPDATE")event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch",event=>{
 const req=event.request;if(req.method!=="GET")return;
 const url=new URL(req.url);if(url.origin!==SCOPE.origin)return;
 const shell=req.mode==="navigate"&&(url.pathname===SCOPE.pathname||url.pathname===new URL(INDEX).pathname);
 // No arbitrary runtime caching, query cache keys or other apps.
 if(!shell&&!URLs.has(url.href)&&!ART_URLS.has(url.href))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),hit=await cache.match(shell?INDEX:req);if(hit)return hit;const response=await fetch(req);if(ART_URLS.has(url.href)&&response.ok&&response.headers.get("content-type")?.startsWith("image/webp"))await cache.put(req,response.clone());return response;})());
});
