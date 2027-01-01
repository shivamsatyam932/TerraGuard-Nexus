// Public route evidence, limited to four fictional fixtures. No visitor coordinates or keys sent.
const tgRouteCache=new Map(),tgRouteInFlight=new Map();
function tgGeoDistance(a,b){const k=Math.PI/180,lat=(a[0]+b[0])/2*k;return Math.hypot((b[0]-a[0])*110570,(b[1]-a[1])*111320*Math.cos(lat))}
function tgExposure(a,b,c,r){const pos=p=>[(p[1]-c[1])*111320*Math.cos(c[0]*Math.PI/180),(p[0]-c[0])*110570];const [x,y]=pos(a),[x2,y2]=pos(b),dx=x2-x,dy=y2-y,A=dx*dx+dy*dy,B=2*(x*dx+y*dy),C=x*x+y*y-r*r,D=B*B-4*A*C;if(A<1e-9||D<=0)return 0;return Math.max(0,Math.min(1,(-B+Math.sqrt(D))/(2*A))-Math.max(0,(-B-Math.sqrt(D))/(2*A)))*Math.sqrt(A)}
function tgRouteJson(value,status=200){return new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"}})}
// Optional, low-volume FOSSGIS fallback. A shared persisted gate enforces >1s
// between requests across isolates and caps daily traffic. No coordinates stored.
async function tgRoutePermitSecondary(env){if(!env?.DB)return false;try{const now=Date.now(),day=Math.floor(now/86400000);
 const lease=await env.DB.prepare("INSERT INTO tg_ai_quota(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET expires=excluded.expires WHERE expires<=? RETURNING count").bind("route:secondary:lease",now+1300,now).first();if(!lease)return false;
 const cap=await env.DB.prepare("INSERT INTO tg_ai_quota(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<40 RETURNING count").bind("route:secondary:day:"+day,(day+2)*86400000).first();return !!cap}catch{return false}}
async function tgFetchRoads(points,env={},steps=false,allowSecondary=true,valid=()=>true){
 const suffix=points.map(p=>p[1]+","+p[0]).join(";")+"?alternatives=true&overview=full&geometries=geojson&steps="+steps;
 async function load(base,source,ms){const r=await fetch(base+suffix,{signal:AbortSignal.timeout(ms),headers:{"User-Agent":"TerraGuard-Nexus/9.3.1 (training; https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site/)","Referer":"https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site/"}});if(!r.ok)throw Error("Routing provider HTTP "+r.status);const d=await r.json();if((d.code&&d.code!=="Ok")||!Array.isArray(d.routes)||!d.routes.some(valid))throw Error("No valid mapped candidate routes.");return {routes:d.routes.filter(valid),source}}
 try{return await load("https://router.project-osrm.org/route/v1/driving/","OSRM public routing service · OpenStreetMap",6500)}catch(e){if(!allowSecondary||!await tgRoutePermitSecondary(env))throw e;return load("https://routing.openstreetmap.de/routed-car/route/v1/driving/","FOSSGIS OSRM routing · OpenStreetMap",6500)}
}
function tgValidRoad(raw,origin,destination,maxDistance=40000000,maxDuration=2592000){const g=raw.geometry?.coordinates;if(!Number.isFinite(raw.distance)||raw.distance<=0||raw.distance>maxDistance||!Number.isFinite(raw.duration)||raw.duration<=0||raw.duration>maxDuration||!Array.isArray(g)||g.length<2||g.length>50000||!g.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))return false;return tgGeoDistance([g[0][1],g[0][0]],origin)<1000&&tgGeoDistance([g.at(-1)[1],g.at(-1)[0]],destination)<1000}
async function tgLoadRoutes(id,s,env){
 const d=await tgFetchRoads([s.origin,s.destination],env,false,true,r=>tgValidRoad(r,s.origin,s.destination,30000,21600));
 const result=[],seen=new Set();
 for(const raw of d.routes.slice(0,3)){
  if(!Number.isFinite(raw.distance)||raw.distance<=0||raw.distance>30000||!Number.isFinite(raw.duration)||raw.duration<=0||raw.duration>21600||!Array.isArray(raw.geometry?.coordinates)||raw.geometry.coordinates.length<2||raw.geometry.coordinates.length>8000)continue;
  const geo=raw.geometry.coordinates.map(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90?[p[1],p[0]]:null);if(geo.some(p=>!p)||tgGeoDistance(geo[0],s.origin)>1000||tgGeoDistance(geo.at(-1),s.destination)>1000)continue;
  const key=JSON.stringify(geo);if(seen.has(key))continue;seen.add(key);
  const exposure=geo.slice(1).reduce((m,b,i)=>m+tgExposure(geo[i],b,s.zone,s.radiusM),0);
  result.push({label:"Mapped option "+(result.length+1),geometry:geo,distanceM:Math.round(raw.distance),durationSeconds:Math.round(raw.duration),exposureM:Math.round(exposure)});
 }
 if(!result.length)throw Error("No valid route geometry returned.");
 const nearest=result.slice().sort((a,b)=>a.distanceM-b.distanceM)[0],lower=result.slice().sort((a,b)=>a.exposureM-b.exposureM||a.distanceM-b.distanceM)[0];nearest.label="Mapped shortest";if(lower!==nearest&&lower.exposureM<nearest.exposureM)lower.label="Lower model exposure";
 return {scenarioId:id,source:d.source,retrievedAt:new Date().toISOString(),mode:"mapped",origin:s.origin,destination:s.destination,zone:s.zone,radiusM:s.radiusM,routes:result,roads:[],warning:"Mapped geometry and modeled travel duration only; no live traffic, closures, verified hazard perimeter, destination availability or safe evacuation route. © OpenStreetMap contributors."};
}
async function agenticRouteApi(req,env){
 if(req.method!=="GET")return tgRouteJson({error:"GET required"},405);
 const id=new URL(req.url).searchParams.get("scenario");
 if(!Object.hasOwn(TG_ROUTE_FIXTURES,id))return tgRouteJson({error:"Choose a published fictional scenario."},400);
 const cached=tgRouteCache.get(id);if(cached&&Date.now()-cached.time<300000)return tgRouteJson(cached.value);
 if(!tgRouteInFlight.has(id))tgRouteInFlight.set(id,tgLoadRoutes(id,TG_ROUTE_FIXTURES[id],env).then(value=>{tgRouteCache.set(id,{time:Date.now(),value});return value}).catch(e=>{const value={scenarioId:id,mode:"unavailable",source:"OSRM routing services",routes:[],error:"Mapped routing unavailable. No route or safe travel claim was assumed."};tgRouteCache.set(id,{time:Date.now(),value});return value}).finally(()=>tgRouteInFlight.delete(id)));
 return tgRouteJson(await tgRouteInFlight.get(id));
}
