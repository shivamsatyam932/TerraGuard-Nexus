// Browser location is an estimate, not a guarantee of a street address.
(function(g){
 const inExtent=(lat,lon)=>typeof lat==="number"&&typeof lon==="number"&&Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=-90&&lat<=90&&lon>=-180&&lon<=180&&!(lat===0&&lon===0);
 function asFix(position,now=Date.now()){
  const c=position?.coords,t=position?.timestamp;
  if(!c||!inExtent(c.latitude,c.longitude)||!Number.isFinite(c.accuracy)||c.accuracy<0||!Number.isFinite(t)||t<now-60000||t>now+5000)return null;
  return {lat:c.latitude,lon:c.longitude,accuracy:c.accuracy,timestamp:t,source:"device"};
 }
 // A reported radius of hundreds of metres is not a reliable rescue starting point.
 const canConfirm=(p,now=Date.now())=>!!p&&inExtent(p.lat,p.lon)&&(p.source!=="device"||(!p.conflict&&Number.isFinite(p.accuracy)&&p.accuracy>=0&&p.accuracy<=150&&Number.isFinite(p.timestamp)&&now-p.timestamp<=60000&&p.timestamp<=now+5000));
 const cityCenters=[
 ["Patna","पटना",25.5941,85.1376],["Chapra","छपरा",25.7792,84.7342],["Darbhanga","दरभंगा",26.1542,85.8918],["Mumbai","मुंबई",19.076,72.8777],["Delhi","दिल्ली",28.6139,77.209],["Chennai","चेन्नई",13.0827,80.2707],["Guwahati","गुवाहाटी",26.1445,91.7362],["Bengaluru","बेंगलुरु",12.9716,77.5946],["Kolkata","कोलकाता",22.5726,88.3639],["Kochi","कोच्चि",9.9312,76.2673],["Srinagar","श्रीनगर",34.0837,74.7973],["Dehradun","देहरादून",30.3165,78.0322],["Shillong","शिलांग",25.5788,91.8933]];
 const cityMatches=(q,lang="en")=>{const v=String(q||"").trim().toLowerCase().replace(/^chhapra$/,"chapra");return cityCenters.filter(x=>[x[0].toLowerCase(),x[1]].includes(v)).map(x=>({name:lang==="hi"?x[1]:x[0],lat:x[2],lon:x[3],source:"search",cityCenter:true}))};
 const distanceKm=(a,b)=>{if(!a||!b||!inExtent(a.lat,a.lon)||!inExtent(b.lat,b.lon))return null;const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad,d=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(d)))};
 // Remember only a user-confirmed planning point in this tab. Never describe it as a live location.
 const SESSION_KEY="tg-confirmed-planning-point-v54";
 function saveConfirmed(storage,p){try{if(!p||!inExtent(p.lat,p.lon))return false;storage.setItem(SESSION_KEY,JSON.stringify({lat:p.lat,lon:p.lon,name:String(p.name||"Selected point").slice(0,240),source:p.source||"manual",accuracy:p.accuracy??null,timestamp:p.timestamp??null,confirmedAt:p.confirmedAt||Date.now()}));return true}catch{return false}}
 function restoreConfirmed(storage,now=Date.now()){try{const p=JSON.parse(storage.getItem(SESSION_KEY)||"null");if(!p||!inExtent(p.lat,p.lon)||!Number.isFinite(p.confirmedAt)||p.confirmedAt>now||now-p.confirmedAt>1800000)return null;return {...p,restored:true}}catch{return null}}
 function clearConfirmed(storage){try{storage.removeItem(SESSION_KEY)}catch{}}

 // Compare estimates rather than trusting a small reported uncertainty radius.
 function compareFixes(fixes){
  const candidates=fixes.filter(Boolean).sort((a,b)=>a.accuracy-b.accuracy||b.timestamp-a.timestamp);
  const best=candidates[0]||null;
  const conflict=candidates.some((a,i)=>candidates.slice(i+1).some(b=>distanceKm(a,b)>Math.max(.3,(a.accuracy+b.accuracy)/1000)));
  const spread=candidates.length>1?Math.max(...candidates.flatMap(a=>candidates.map(b=>distanceKm(a,b)||0))):0;
  return {fix:best?{...best,conflict}:null,conflict,candidates,spreadKm:spread};
 }
 // Accept explicit pin coordinates, not an arbitrary map viewport or unresolved short link.
 function parseMapPin(input){
  const raw=String(input||"").trim(),pair=/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/;
  const read=v=>{const m=String(v||"").trim().match(pair);if(!m)return null;const lat=Number(m[1]),lon=Number(m[2]);return inExtent(lat,lon)?{lat,lon,source:"manual"}:null};
  const direct=read(raw);if(direct)return {pin:direct,error:null};
  if(!raw)return {pin:null,error:"empty"};
  if(raw.match(pair))return {pin:null,error:"outside"};
  try{const u=new URL(raw);const host=u.hostname.toLowerCase();
   if(u.protocol!=="https:")return {pin:null,error:"unsupported"};
   if(host==="maps.app.goo.gl"||host==="goo.gl")return {pin:null,error:"short_link"};
   if(!/^(?:www\.|maps\.)?google\.(?:com|co\.in|in)$/.test(host)||!(u.pathname.startsWith("/maps")||host.startsWith("maps.")))return {pin:null,error:"unsupported"};
   if(u.pathname.includes("/dir")||u.searchParams.has("destination")||u.searchParams.has("origin"))return {pin:null,error:"ambiguous"};
   for(const k of ["query","q"]){const pin=read(u.searchParams.get(k));if(pin)return {pin,error:null}}
   const data=decodeURIComponent(u.pathname),coords=[...data.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
   if(coords.length===1){const pin=read(coords[0][1]+","+coords[0][2]);if(pin)return {pin,error:null};return {pin:null,error:"outside"}}
   if(coords.length>1)return {pin:null,error:"ambiguous"};
   return {pin:null,error:"no_pin"};
  }catch{return {pin:null,error:"unsupported"}}
 }
 function sample(geo,{deadlineMs=18000,onProgress=()=>{},now=Date.now}={}){
  let done=false,id=null,timer,reason="timeout",resolve,normalDone=typeof geo?.getCurrentPosition!=="function",preciseDone=typeof geo?.watchPosition!=="function",normal=null,precise=null,lastProgress="";
  const promise=new Promise(r=>{resolve=r});
  function result(){return compareFixes([normal,precise])}
  function finish(error){if(done)return;done=true;clearTimeout(timer);if(id!==null)try{geo.clearWatch(id)}catch{}const r=result();resolve(error==="cancelled"||error==="denied"?{fix:null,error,conflict:false,candidates:[],spreadKm:0}:{...r,error:r.fix?null:error})}
  function progress(){
   const r=result(),f=r.fix;
   if(f){const sig=[f.lat,f.lon,f.accuracy,f.method,r.conflict,r.candidates.length,r.spreadKm].join("|");if(sig!==lastProgress){lastProgress=sig;try{onProgress(f,r)}catch{}}}
   if(normalDone&&preciseDone&&f&&f.accuracy<=75&&!r.conflict)finish(null)
  }
  function receive(p,method){
   if(done)return;const f=asFix(p,now());if(!f){reason="invalid_or_stale";if(method==="standard"){normalDone=true;progress()}return}
   f.method=method;if(method==="precise")preciseDone=true;
   if(method==="standard"){normal=f;normalDone=true}
   else if(!precise||f.accuracy<precise.accuracy||f.accuracy===precise.accuracy&&f.timestamp>=precise.timestamp||distanceKm(f,precise)>Math.max(.3,(f.accuracy+precise.accuracy)/1000))precise=f;
   progress();
  }
  function fail(e,method){if(done)return;reason=e?.code===1?"denied":e?.code===2?"unavailable":"timeout";if(e?.code===1){finish(reason);return}if(method==="standard"){normalDone=true;progress()}else{preciseDone=true;progress()}}
  if(!geo?.watchPosition&&!geo?.getCurrentPosition){finish("unavailable");return {promise,cancel:()=>finish("cancelled")}}
  timer=setTimeout(()=>finish(reason),deadlineMs);
  // Standard request can return a different device estimate. Both requests disallow cached positions.
  if(geo.getCurrentPosition)try{geo.getCurrentPosition(p=>receive(p,"standard"),e=>fail(e,"standard"),{enableHighAccuracy:false,maximumAge:0,timeout:deadlineMs})}catch{normalDone=true}
  if(!done&&geo.watchPosition)try{id=geo.watchPosition(p=>receive(p,"precise"),e=>fail(e,"precise"),{enableHighAccuracy:true,maximumAge:0,timeout:deadlineMs});if(done&&id!==null)try{geo.clearWatch(id)}catch{}}catch{if(normalDone)finish("unavailable")}
  else if(!done&&!geo.watchPosition&&normalDone)finish(reason);
  return {promise,cancel:()=>finish("cancelled")};
 }
 // Two distinct, recent readings must agree before travel is accepted.
 function movement(previous, observations, now=Date.now()){
  const fresh=observations.filter(f=>canConfirm(f,now)&&f.source==="device").sort((a,b)=>a.timestamp-b.timestamp);
  const a=fresh.at(-2),b=fresh.at(-1);
  if(!previous||!b)return {state:"uncertain"};
  const km=distanceKm(previous,b), threshold=Math.max(.25,((previous.accuracy||0)+b.accuracy)/1000);
  if(km<=threshold)return {state:"unchanged",fix:b};
  if(!a||b.timestamp-a.timestamp<2000)return {state:"pending",fix:b};
  if(distanceKm(a,b)>Math.max(.25,(a.accuracy+b.accuracy)/1000))return {state:"conflict",fix:b};
  const elapsed=(b.timestamp-(previous.timestamp||previous.confirmedAt))/3600000;
  if(!(elapsed>0)||km/elapsed>180||km>10||previous.source!=="device"||previous.restored)return {state:"review",fix:b};
  return {state:"update",fix:b};
 }
 function monitor(geo,{onFix=()=>{},onError=()=>{},now=Date.now}={}){
  let stopped=false,id=null;const recent=[];
  if(!geo?.watchPosition){onError("unavailable");return ()=>{}}
  try{id=geo.watchPosition(p=>{if(stopped)return;const f=asFix(p,now());if(!f||!canConfirm(f,now())){onError("uncertain");return}if(!recent.length||recent.at(-1).timestamp!==f.timestamp)recent.push(f);while(recent.length>4)recent.shift();onFix(f,recent.slice())},e=>{if(!stopped)onError(e?.code===1?"denied":"unavailable")},{enableHighAccuracy:true,maximumAge:0,timeout:20000})}catch{onError("unavailable")}
  return ()=>{stopped=true;if(id!==null)try{geo.clearWatch(id)}catch{}};
 }
 g.TGLocator={movement,monitor,inExtent,asFix,canConfirm,sample,cityMatches,distanceKm,saveConfirmed,restoreConfirmed,clearConfirmed,compareFixes,parseMapPin};
})(globalThis);
