"use strict";
// Versioned, scope-isolated public assets only. No personal data or third-party responses.
const VERSION="2.6.0";
const PREFIX="teacherchi-shell:"+self.registration.scope+":";
const CACHE=PREFIX+VERSION;
const SCOPE=new URL(self.registration.scope);
const ASSETS=["./index.html","./manifest.webmanifest","./pwa.js","./icons/icon-192.png","./icons/icon-512.png"];
const URLs=new Set(ASSETS.map(p=>new URL(p,SCOPE).href));
const INDEX=new URL("./index.html",SCOPE).href;
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([...URLs].map(url=>new Request(url,{cache:"reload"})));})());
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
 if(!shell&&!URLs.has(url.href))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),hit=await cache.match(shell?INDEX:req);if(hit)return hit;return fetch(req);})());
});
