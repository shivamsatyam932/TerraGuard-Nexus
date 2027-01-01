import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../v3/public/assets/location53.js';
import '../v3/public/assets/assistant5.js';
import worker from '../dist/server/index.js';
const L=globalThis.TGLocator,A=globalThis.TGEvidence;
const fix=(accuracy,timestamp=Date.now(),latitude=25.61,longitude=85.13)=>({coords:{latitude,longitude,accuracy},timestamp});
const request=(path,body)=>worker.fetch(new Request('https://fixture.test'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),{},{});
test('device reports invalid, stale, out-of-extent and future fixes are rejected',()=>{
 assert.ok(L.asFix(fix(50)));assert.equal(L.asFix(fix(50,Date.now()-61000)),null);assert.equal(L.asFix(fix(50,Date.now()+6000)),null);assert.equal(L.asFix(fix(50,Date.now(),91,85)),null);assert.ok(L.asFix(fix(50,Date.now(),51.5,-.12)));assert.equal(L.asFix(fix(-1)),null);assert.equal(L.asFix(fix(NaN)),null);
});
test('coarse device estimates cannot be confirmed without manual correction',()=>{
 assert.equal(L.canConfirm(L.asFix(fix(5001))),false);assert.equal(L.canConfirm(L.asFix(fix(80))),true);
 assert.equal(L.canConfirm({...L.asFix(fix(70)),timestamp:Date.now()-70000}),false);
 assert.equal(L.canConfirm({source:'manual',lat:25.61,lon:85.13}),true);
 assert.equal(L.canConfirm({source:'manual',lat:0,lon:0}),false);
});
test('fresh high-accuracy watch uses no cached reading and clears on sufficient precision',async()=>{
 let cleared=[],seen=[],cb,opts;
 const geo={watchPosition(on,err,o){cb=on;opts=o;return 42},clearWatch(id){cleared.push(id)}};
 const job=L.sample(geo,{deadlineMs:60,onProgress:f=>seen.push(f.accuracy)});
 cb(fix(30,Date.now()-90000));cb(fix(1200));cb(fix(1700));cb(fix(35));
 const r=await job.promise;assert.equal(r.fix.accuracy,35);assert.deepEqual(seen,[1200,35]);assert.deepEqual(cleared,[42]);assert.equal(opts.enableHighAccuracy,true);assert.equal(opts.maximumAge,0);
});
test('timeout returns best estimate and never claims a coarse reading is confirmed',async()=>{
 let cb,cleared=false;const job=L.sample({watchPosition(on){cb=on;return 3},clearWatch(){cleared=true}},{deadlineMs:12});
 cb(fix(3000));cb(fix(600));const r=await job.promise;assert.equal(r.fix.accuracy,600);assert.equal(L.canConfirm(r.fix),false);assert.equal(cleared,true);
});
test('permission denial, missing provider and cancellation terminate the watch',async()=>{
 let err,cleared=0;const geo={watchPosition(on,e){err=e;return 3},clearWatch(){cleared++}};
 const a=L.sample(geo);err({code:1});assert.equal((await a.promise).error,'denied');assert.equal(cleared,1);
 const b=L.sample(geo);b.cancel();assert.equal((await b.promise).error,'cancelled');assert.equal(cleared,2);
 assert.equal((await L.sample(null).promise).error,'unavailable');
});
test('where am I works without AI and correctly distinguishes selected location from physical location',async()=>{
 const prompts=['Where am I?','do you know where am i','What is my current location?','मैं कहाँ हूँ','main kaha hu'];
 for(const q of prompts){assert.equal(A.isLocationQuestion(q),true);const a=await(await request('/api/agent',{question:q})).json();assert.equal(a.reason,'location_query');assert.equal(a.actions[0].type,'location');assert.equal(a.evidence,null)}
 assert.equal(A.isLocationQuestion('Where is the nearest hospital?'),false);
 const a=await(await request('/api/agent',{question:'do you know where am i',lat:25.61,lon:85.13,location:'Patna',source:'device',accuracy:80})).json();
 assert.match(a.answer,/Patna/);assert.match(a.answer,/±80 m/);assert.match(a.answer,/not proof/);assert.equal(a.mode,'evidence');
});
test('reverse lookup returns only approximate locality, not snapped provider coordinates',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async u=>{const x=new URL(String(u));assert.equal(x.hostname,'nominatim.openstreetmap.org');assert.equal(x.searchParams.get('lat'),'25.61');assert.equal(x.searchParams.get('lon'),'85.13');assert.equal(x.searchParams.get('zoom'),'14');return new Response(JSON.stringify({lat:25.62,lon:85.14,display_name:'Wrong street',address:{suburb:'Locality',city:'Patna',state:'Bihar',country_code:'in'}}))};
 try{const r=await request('/api/reverse',{lat:25.61,lon:85.13});assert.equal(r.status,200);const a=await r.json();assert.deepEqual(a,{locality:'Locality, Patna, Bihar',countryCode:'in',source:'OpenStreetMap / Nominatim',approximate:true});assert.equal((await request('/api/reverse',{lat:91,lon:0})).status,400)}finally{globalThis.fetch=original}
});
test('release loads GPS script and exposes explicit starting point confirmation',async()=>{
 const h=await(await worker.fetch(new Request('https://fixture.test/'))).text();assert.match(h,/location53\.js\?v=9\.3\.1/);
 const j=await(await worker.fetch(new Request('https://fixture.test/assets/nexus.js?v=5.9.0'))).text();assert.match(j,/TGLocator\.sample/);assert.match(j,/Choose on map/);assert.match(j,/Confirm this location/);assert.match(j,/Distances are straight-line estimates/);assert.match(j,/selected!==origin/);assert.match(j,/const uncertain=p.source==="device"&&!TGLocator.canConfirm\(p\)/);assert.doesNotMatch(j,/enableHighAccuracy:false/);
});
