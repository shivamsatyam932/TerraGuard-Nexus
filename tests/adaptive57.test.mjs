import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../v3/public/assets/location53.js';
import '../v3/public/assets/voice56.js';
const L=globalThis.TGLocator, now=1700000000000;
const fix=(lat,lon,at=now,accuracy=25)=>({lat,lon,accuracy,timestamp:at,source:'device'});
const cities=[[25.5941,85.1376],[25.7792,84.7342],[28.6139,77.209],[19.076,72.8777],[25.02,85.39]];
for(const [i,[lat,lon]] of cities.entries())test('controlled location '+i+' accepts fresh precise fix, rejects coarse and stale',()=>{
 assert.ok(L.canConfirm(fix(lat,lon),now));assert.equal(L.canConfirm(fix(lat,lon,now,500),now),false);assert.equal(L.canConfirm(fix(lat,lon,now-61000),now),false);
});
test('two fresh readings allow plausible local movement after user opted in',()=>{
 const prior={...fix(25.59,85.13,now-300000),confirmedAt:now-300000};
 assert.equal(L.movement(prior,[fix(25.596,85.135,now-3000),fix(25.5961,85.1351)],now).state,'update');
});
test('wrong device city cannot overwrite a manual confirmed origin',()=>{
 const prior={...fix(25.5941,85.1376,now-300000),source:'manual',confirmedAt:now-300000};
 const f=[fix(25.7792,84.7342,now-3000),fix(25.7792,84.7342)];
 assert.equal(L.movement(prior,f,now).state,'review');assert.equal(L.movement({...prior,source:'device'},f,now).state,'review');
});
test('single or conflicting travel readings are not accepted',()=>{
 const prior=fix(25.59,85.13,now-300000);
 assert.equal(L.movement(prior,[fix(25.596,85.135)],now).state,'pending');
 assert.equal(L.movement(prior,[fix(25.596,85.135,now-3000),fix(25.78,84.73)],now).state,'conflict');
});
test('watch requests fresh high accuracy, rejects coarse/stale, supports cancellation and denial',()=>{
 let cb,err,stopped=false;const errors=[],result=[];
 const stop=L.monitor({watchPosition(f,e,o){cb=f;err=e;assert.equal(o.maximumAge,0);assert.equal(o.enableHighAccuracy,true);return 5},clearWatch(id){assert.equal(id,5);stopped=true}},{now:()=>now,onFix:f=>result.push(f),onError:e=>errors.push(e)});
 const p=(timestamp,accuracy)=>({coords:{latitude:25.59,longitude:85.13,accuracy},timestamp});
 cb(p(now-70000,20));cb(p(now,500));cb(p(now,20));err({code:1});stop();cb(p(now,20));assert.deepEqual(errors,['uncertain','uncertain','denied']);assert.equal(result.length,1);assert.ok(stopped);
});
test('local silence gate handles quiet and noisy non-speech without prematurely transcribing',()=>{
 const gate=globalThis.TGVoiceCapture.silenceGate();for(let t=0;t<3000;t+=100)assert.equal(gate(.01,t),false);
 for(let t=3000;t<4000;t+=100)assert.equal(gate(.09,t),false);
 for(let t=4000;t<5300;t+=100)assert.equal(gate(.006,t),false);assert.equal(gate(.006,5300),true);
});
