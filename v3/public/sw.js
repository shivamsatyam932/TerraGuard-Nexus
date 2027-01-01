// Release-specific offline shell; never answer a new-release request with an older asset.
const CACHE="tg-shell-v9.3.1-correction72",V="9.3.1";
const scripts=["lucide","leaflet","acei","modes","signalzero","assistant5","voice51","voice56","location53","navigation58","states","operations59","phase60","workspace72","voice72","safety81","nexus"].map(x=>"/assets/"+x+".js?v="+V);
const styles=["leaflet","modes","operations59","workspace72","design81","design82","design90"].map(x=>"/assets/"+x+".css?v="+V);
const urls=["/","/index.html",...scripts,...styles,"/assets/voice-worker51.js?v="+V,"/assets/phone-location56.svg","/assets/media/workspaces.webp","/assets/media/earth-india.jpg","/assets/media/aurora.jpg","/assets/media/weather-scenes.webp","/assets/media/weather-night.webp"];
self.addEventListener("install",e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await Promise.allSettled(urls.map(x=>c.add(new Request(x,{cache:"reload"}))));await self.skipWaiting()})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("tg-shell-")&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
 // Never cache authorization callback URLs or their one-time parameters.
 if(u.searchParams.has("code")||u.searchParams.has("state")||u.searchParams.has("key")||u.searchParams.has("error"))return;
 const key=u.pathname+u.search;
 if(!urls.includes(key)&&!(e.request.mode==="navigate"&&u.pathname==="/"))return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  try{const r=await fetch(e.request,{cache:"no-cache"});if(r.ok)await c.put(e.request,r.clone());return r}
  catch{return await c.match(e.request)||new Response("Offline: this release asset is not cached.",{status:503})}
 })());
});
