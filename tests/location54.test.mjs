import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../v3/public/assets/location53.js';
import fs from 'node:fs';
const L=globalThis.TGLocator;
const load=n=>fs.readFileSync(new URL('../v3/public/assets/'+n,import.meta.url),'utf8');
test('a fresh but coarse 500 metre reading cannot be confirmed as a device pin',()=>{
 const p={source:'device',lat:25.779,lon:84.782,accuracy:500,timestamp:Date.now()};assert.equal(L.canConfirm(p),false);assert.equal(L.canConfirm({...p,accuracy:90}),true);
});
test('city search is an explicit reference point, not a replacement GPS location',()=>{
 const choices=L.cityMatches('Patna');assert.equal(choices.length,1);assert.equal(choices[0].cityCenter,true);assert.equal(choices[0].source,'search');assert.equal(L.cityMatches('पटना','hi')[0].name,'पटना');assert.equal(L.cityMatches('Patna Junction').length,0);
 const wrong={lat:25.779,lon:84.782},d=L.distanceKm(wrong,choices[0]);assert.ok(d>30&&d<50);assert.equal(L.canConfirm(choices[0]),true);
});
test('chosen planning point is session scoped and expires instead of silently reusing stale location',()=>{
 const m=new Map(),storage={setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k),removeItem:k=>m.delete(k)},at=Date.now();
 assert.equal(L.restoreConfirmed(storage,at),null);const p={...L.cityMatches('Patna')[0],confirmedAt:at};L.saveConfirmed(storage,p);assert.equal(L.restoreConfirmed(storage,at+1000).restored,true);assert.equal(L.restoreConfirmed(storage,at+1800001),null);L.clearConfirmed(storage);assert.equal(L.restoreConfirmed(storage,at),null);
});
test('citizen GPS confirmation allows inline search and ignores superseded device reads',()=>{
 const s=load('nexus.js');assert.match(s,/id="locPlaceSearch"/);assert.match(s,/cancelSample\(\);const id=\+\+s.search/);assert.match(s,/s.sample!==sample/);assert.match(s,/moved&&!s.userMoved/);assert.match(s,/Low accuracy/);assert.match(s,/Search your actual city/);assert.match(s,/maxNativeZoom:17,maxZoom:19/);
});
test('real geography and mission plan allow cursor scroll zoom with separate camera persistence and overzoom',()=>{
 const s=load('modes.js');assert.match(s,/scrollWheelZoom:true/);assert.doesNotMatch(s,/scrollWheelZoom:false/);assert.match(s,/maxNativeZoom:S.mapKind==='sat'\?14:17,maxZoom:19/);assert.match(s,/S.camera\?\.center/);assert.match(s,/modelZoom\(e.deltaY/);assert.match(s,/mapreset/);
});
test('atlas previews GPS without selecting an unconfirmed location; street and 3D zoom supported',()=>{
 const s=load('app.js'),b=s.slice(s.indexOf('$("locateBtn").onclick='),s.indexOf('function clearEvidence'));assert.match(b,/TGLocator.sample/);assert.match(b,/state.gps=/);assert.doesNotMatch(b,/select\(p\.lat/);assert.match(b,/selected origin has not changed/);assert.match(s,/scrollZoom:true/);assert.match(s,/TG3D.zoom/);
});

test('role assistants remain accessible through header shortcuts and use real scenario results',async()=>{
 const s=load('nexus.js');assert.match(s,/grid\.after\(dock\)/);assert.match(s,/tg60AssistantJump/);assert.match(s,/Rescue intelligence assistant/);assert.match(s,/Command intelligence assistant/);assert.match(s,/Which model mission has priority/);assert.match(s,/Compare evacuation strategies/);
 await import('../v3/public/assets/acei.js');await import('../v3/public/assets/assistant5.js');const E=globalThis.TGEvidence;
 const scenario={scenarioId:'patna',outage:.5,shelterScale:.6};const plan=E.planningData({scenario});
 assert.equal(plan.scenario.id,'patna');assert.equal(plan.params.outage,.5);assert.ok(plan.rescue.missions.length);assert.ok(plan.results.acei.shelterLoads.length);
 let a=E.respond({scope:'rescue',question:'Which model mission has priority?',scenario});assert.match(a.answer,/synthetic planning/);assert.ok(a.answer.includes(plan.rescue.missions[0].label));
 a=E.respond({scope:'command',question:'Compare evacuation strategies',scenario});assert.ok(a.answer.includes('ACEI: '+plan.results.acei.evacuated));assert.match(a.answer,/not live field/);
 a=E.respond({scope:'command',question:'Review shelter capacity',scenario});assert.ok(a.answer.includes(plan.results.acei.shelterLoads[0].label));
});
