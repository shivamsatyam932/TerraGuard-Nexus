import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../v3/public/assets/voice51.js';
import '../v3/public/assets/voice56.js';
import '../v3/public/assets/location53.js';
import fs from 'node:fs';
const {create}=globalThis.TGVoiceCapture;
const V=globalThis.TGVoice, L=globalThis.TGLocator;
const tick=()=>new Promise(r=>setImmediate(r));
function fixture({brave=false,denied=false,delay=false}={}){
 let native,rec,worker,requests=0,tracks=0,grant;
 class SR{constructor(){native=this}start(){this.started=true;this.onstart?.()}stop(){this.stopped=true;this.onend?.()}abort(){this.aborted=true}}
 const stream={getTracks:()=>[{stop(){tracks++}}]};
 class Recorder{constructor(){rec=this;this.state='inactive';this.mimeType='audio/webm'}start(){this.state='recording'}stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['audio'])});this.onstop?.()}}
 class Worker{constructor(){worker=this}postMessage(m){this.message=m}terminate(){this.terminated=true}}
 const states=[],text=[],env={navigator:{...(brave?{brave:{}}:{}),mediaDevices:{getUserMedia(){requests++;if(denied)return Promise.reject({name:'NotAllowedError'});if(delay)return new Promise(r=>grant=()=>r(stream));return Promise.resolve(stream)}}},SpeechRecognition:SR,MediaRecorder:Recorder,Worker,TGVoice:{...V,decode:async()=>new Float32Array([.1,.2])}};
 const c=create({env,language:'hi-IN',localLanguage:'hindi',onState:(...x)=>states.push(x),onText:x=>text.push(x)});
 return {c,states,text,get native(){return native},get rec(){return rec},get worker(){return worker},get requests(){return requests},get tracks(){return tracks},grant:()=>grant()};
}
test('one click immediately starts native speech recognition, with selected language and transcript',()=>{
 const f=fixture(); f.c.start();assert.equal(f.native.started,true);assert.equal(f.native.lang,'hi-IN');assert.equal(f.states.at(-1)[0],'listening');
 f.native.onresult({results:[Object.assign([{transcript:'मुझे मदद चाहिए'}],{isFinal:true})]});f.native.onend();assert.deepEqual(f.text,['मुझे मदद चाहिए']);assert.equal(f.states.at(-1)[0],'ready');assert.equal(f.c.active(),false);
});
test('Brave starts actual media capture directly, then stop triggers local ASR without engine selection',async()=>{
 const f=fixture({brave:true}); f.c.start();assert.equal(f.requests,1);assert.equal(f.native,undefined);await tick();assert.equal(f.rec.state,'recording');assert.equal(f.states.at(-1)[0],'listening');f.c.toggle();await tick();assert.equal(f.worker.message.type,'transcribe');assert.equal(f.worker.message.language,'hindi');assert.ok(f.tracks>0);f.worker.onmessage({data:{state:'transcript',text:'नमस्ते'}});assert.deepEqual(f.text,['नमस्ते']);assert.equal(f.states.at(-1)[0],'ready');f.c.destroy();
});
test('unsupported native speech service switches to actual local recorder',async()=>{
 const f=fixture();f.c.start();f.native.onerror({error:'network'});await tick();assert.equal(f.requests,1);assert.equal(f.rec.state,'recording');assert.equal(f.states.at(-1)[0],'listening');f.c.cancel();assert.ok(f.tracks>0);assert.equal(f.c.active(),false);
});
test('microphone denial is an error, not fake listening; cancellation releases late permission grant',async()=>{
 const denied=fixture({brave:true,denied:true});denied.c.start();await tick();assert.equal(denied.states.at(-1)[0],'error');assert.match(denied.states.at(-1)[1],/permission denied/);
 const pending=fixture({brave:true,delay:true});pending.c.start();pending.c.cancel();pending.grant();await tick();assert.equal(pending.rec,undefined);assert.equal(pending.tracks,1);
});
test('a shared stale coarse estimate cannot be confirmed even if both requests agree',()=>{
 const p={lat:25.77907,lon:84.78207,source:'device',accuracy:500,timestamp:Date.now()};assert.equal(L.compareFixes([p,p]).conflict,false);assert.equal(L.canConfirm(p),false);
});
test('phone landing and inline speech are wired into Citizen and the two Operations roles',()=>{
 const src=fs.readFileSync(new URL('../v3/public/assets/nexus.js',import.meta.url),'utf8');assert.match(src,/phone-location/);assert.match(src,/phoneCopy.*clipboard\.writeText/);assert.match(src,/voiceSession=capture;capture.start\(\)/);assert.match(src,/inlineVoiceStatus/);assert.doesNotMatch(src,/localPrepare|nativeVoice|voicePanel/);assert.match(src,/const initialWorkspace=new URLSearchParams\(location.search\).get\("workspace"\)/);assert.match(src,/navigate\(phoneLocation\?"citizen":\["citizen","command","rescue"\].includes\(initialWorkspace\)/);
});
