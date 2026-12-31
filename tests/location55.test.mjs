import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../v3/public/assets/location53.js';
import fs from 'node:fs';
const L=globalThis.TGLocator;
const fix=(latitude,longitude,accuracy,timestamp=Date.now())=>({coords:{latitude,longitude,accuracy},timestamp});
const patna=(a=65)=>fix(25.61,85.13,a);
const chapra=(a=500)=>fix(25.77907,84.78207,a);
function mock(){
 const callbacks={},opts={},cleared=[];
 return {callbacks,opts,cleared,geo:{
  getCurrentPosition(ok,err,o){callbacks.standard=ok;callbacks.standardError=err;opts.standard=o},
  watchPosition(ok,err,o){callbacks.precise=ok;callbacks.preciseError=err;opts.precise=o;return 7},
  clearWatch(id){cleared.push(id)}
 }};
}
test('two fresh browser position modes are requested and a good agreement can finish early',async()=>{
 const m=mock(),job=L.sample(m.geo,{deadlineMs:80});
 assert.equal(m.opts.standard.enableHighAccuracy,false);assert.equal(m.opts.standard.maximumAge,0);
 assert.equal(m.opts.precise.enableHighAccuracy,true);assert.equal(m.opts.precise.maximumAge,0);
 m.callbacks.standard(patna(120));m.callbacks.precise(patna(55));const r=await job.promise;
 assert.equal(r.conflict,false);assert.equal(r.fix.accuracy,55);assert.equal(r.candidates.length,2);assert.deepEqual(m.cleared,[7]);
});
test('Patna and Chapra disagreement is detected even if one mode claims high precision',async()=>{
 const m=mock(),job=L.sample(m.geo,{deadlineMs:15});
 m.callbacks.standard(patna(70));m.callbacks.precise(chapra(50));const r=await job.promise;
 assert.equal(r.conflict,true);assert.ok(r.spreadKm>30);assert.equal(r.candidates.length,2);
 assert.equal(L.canConfirm(r.fix),false);
});
test('do not finish on a precise reading before standard mode can contradict it',async()=>{
 const m=mock(),job=L.sample(m.geo,{deadlineMs:18});
 m.callbacks.precise(chapra(40));let done=false;job.promise.then(()=>done=true);await Promise.resolve();assert.equal(done,false);
 m.callbacks.standard(patna(60));const r=await job.promise;assert.equal(r.conflict,true);
});
test('a subsequent better estimate replaces the old city and resolves disagreement',async()=>{
 const m=mock(),seen=[],job=L.sample(m.geo,{deadlineMs:100,onProgress:(f,r)=>seen.push({f,r})});
 m.callbacks.precise(chapra(65));m.callbacks.standard(patna(80));m.callbacks.precise(patna(40));let r=await job.promise;
 assert.equal(r.conflict,false);assert.equal(r.fix.lon,85.13);assert.equal(L.canConfirm(r.fix),true);
 assert.ok(seen.some(v=>v.r.conflict));assert.equal(seen.at(-1).f.lon,85.13);
});
test('a late callback is ignored once an explicit location change cancels acquisition',async()=>{
 const m=mock(),seen=[],job=L.sample(m.geo,{deadlineMs:100,onProgress:f=>seen.push(f)});
 m.callbacks.precise(chapra());job.cancel();m.callbacks.standard(patna(50));const r=await job.promise;
 assert.equal(r.error,'cancelled');assert.equal(r.fix,null);assert.equal(seen.length,1);assert.deepEqual(m.cleared,[7]);
});
test('a Google Maps pin uses its explicit coordinates, never the viewport center',()=>{
 const r=L.parseMapPin('https://www.google.com/maps/place/Example/@25.7,84.8,14z/data=!3d25.61!4d85.13');
 assert.deepEqual(r.pin,{lat:25.61,lon:85.13,source:'manual'});
 assert.deepEqual(L.parseMapPin('25.6100, 85.1300').pin,r.pin);
 assert.deepEqual(L.parseMapPin('https://www.google.com/maps/search/?api=1&query=25.61%2C85.13').pin,r.pin);
 assert.equal(L.parseMapPin('https://www.google.com/maps/@25.61,85.13,15z').error,'no_pin');
 assert.equal(L.parseMapPin('https://maps.app.goo.gl/example').error,'short_link');
 assert.equal(L.parseMapPin('https://example.com/maps?query=25.61,85.13').error,'unsupported');
 assert.equal(L.parseMapPin('https://www.google.com/maps/dir/?origin=25.61,85.13&destination=25.6,85.1').error,'ambiguous');
 assert.equal(L.parseMapPin('0, 0').error,'outside');
});
test('GPS import and recentering are wired to both location search and explicit confirmation',()=>{
 const s=fs.readFileSync(new URL('../v3/public/assets/nexus.js',import.meta.url),'utf8');
 assert.match(s,/locImportApply.*parseMapPin/);assert.match(s,/cancelSample\(\);s.search\+\+.*Imported map pin/);
 assert.match(s,/update\(f,moved&&!s.userMoved\)/);assert.match(s,/p.conflict\?tr/);
 assert.match(s,/locImportDetails/);assert.match(s,/showComparison\(r\)/);assert.match(s,/const uncertain=p.source==="device"&&!TGLocator.canConfirm\(p\)/);
});
