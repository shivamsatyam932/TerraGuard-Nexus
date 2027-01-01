import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../v3/public/assets/voice72.js',import.meta.url),'utf8');
function setup(voices=[]){
 const events=new Map(),timers=new Map(),spoken=[],messages=[];let seq=0;
 class Utterance{constructor(text){this.text=text}}
 const speechSynthesis={getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){},resume(){},addEventListener:(n,f)=>events.set(n,f),removeEventListener:(n,f)=>{if(events.get(n)===f)events.delete(n)}};
 const window={speechSynthesis,SpeechSynthesisUtterance:Utterance,navigator:{language:'en-US'}},ctx={window,localStorage:{getItem:()=>null},setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(source,ctx);
 return {voice:window.TGVoice72,spoken,messages,play:(text='Test answer.',locale='en-IN')=>window.TGVoice72.speak(text,locale,x=>messages.push(x)),load:v=>{voices=v;events.get('voiceschanged')?.()},timeout:()=>[...timers.values()][0]?.()};
}
const voice=(lang,name=lang)=>({lang,name,voiceURI:name});
test('Android empty voice list attempts default speech during user click instead of rejecting en-IN',()=>{const f=setup();f.play();assert.equal(f.spoken.length,1);assert.equal(f.spoken[0].lang,'en-IN');assert.equal(f.spoken[0].voice,undefined);f.spoken[0].onstart();f.spoken[0].onend();assert.match(f.messages.at(-1),/Finished/);});
test('normalizes locale tags, prefers Indian English, falls back to any English voice',()=>{const f=setup([voice('en-US'),voice('en_IN')]);f.play();assert.equal(f.spoken[0].voice.lang,'en_IN');const g=setup([voice('en-GB')]);g.play();assert.equal(g.spoken[0].voice.lang,'en-GB');});
test('late Android voices trigger one actual retry; stale events cannot advance queue',()=>{const f=setup();f.play();const old=f.spoken[0];f.load([voice('en-GB')]);assert.equal(f.spoken.length,2);assert.equal(f.spoken[1].voice.lang,'en-GB');old.onend();assert.equal(f.spoken.length,2);f.spoken[1].onstart();f.spoken[1].onend();assert.match(f.messages.at(-1),/Finished/);});
test('unavailable language uses bounded default locale retry and honest final failure',()=>{const f=setup();f.play();f.spoken[0].onerror({error:'language-unavailable'});assert.equal(f.spoken.length,2);assert.equal(f.spoken[1].lang,'en-US');f.spoken[1].onerror({error:'synthesis-unavailable'});assert.match(f.messages.at(-1),/could not play/);assert.equal(f.spoken.length,2);});
test('silent engine uses one watchdog retry; stop invalidates delayed callbacks',()=>{const f=setup();f.play();f.timeout();assert.equal(f.spoken.length,2);f.voice.stop();f.spoken[1].onend();f.timeout();assert.equal(f.spoken.length,2);});
test('Hindi stays Hindi when voices are absent; multiple short chunks safely complete',()=>{const f=setup([voice('en-US')]);f.play('नमस्ते। परीक्षण।','hi-IN');assert.equal(f.spoken[0].lang,'hi-IN');assert.equal(f.spoken[0].voice,undefined);f.spoken[0].onstart();f.spoken[0].onend();assert.equal(f.spoken.length,2);f.spoken[1].onstart();f.spoken[1].onend();assert.match(f.messages.at(-1),/Finished/);});
