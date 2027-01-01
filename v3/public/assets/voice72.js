/* Device voice selection, speech-friendly text and honest capability detection. */
(()=>{
const synth=window.speechSynthesis,E=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let prefs={rate:.94,volume:1,mute:false,voices:{}};try{prefs={...prefs,...JSON.parse(localStorage.getItem("tg-voice72")||"{}")}}catch{}
let prior=null,utterances=[],playing=0,startTimer=null,voiceListener=null;
const save=()=>{try{localStorage.setItem("tg-voice72",JSON.stringify(prefs))}catch{}};
const normalize=lang=>String(lang||"").replaceAll("_","-").toLowerCase();
function allVoices(){try{return Array.from(synth?.getVoices?.()||[])}catch{return []}}
function voices(locale){const language=normalize(locale).split("-")[0];return allVoices().filter(v=>normalize(v.lang).split("-")[0]===language).sort((a,b)=>score(b,locale)-score(a,locale))}
function score(v,locale){return (normalize(v.lang)===normalize(locale)?100:0)+(/natural|neural|online|premium|enhanced/i.test(v.name)?30:0)+(/india|indian|hindi/i.test(v.name)?10:0)+(v.default?5:0)}
function clean(s){return String(s).replace(/https?:\/\/\S+/gi,"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/```[\s\S]*?```/g,"").replace(/(^|\n)[#>*-]+\s*/g,"$1").replace(/[*_`#]/g,"").replace(/\b(112|108|102|101|100|1070|1077|1033|1098)\b/g,n=>n.split("").join(" ")).replace(/\s+/g," ").trim().slice(0,1800)}
function clearWait(){if(startTimer!==null)clearTimeout(startTimer);startTimer=null;if(voiceListener)synth?.removeEventListener?.("voiceschanged",voiceListener);voiceListener=null}
function stop(){playing++;clearWait();try{synth?.cancel()}catch{}utterances=[]}
function speak(text,locale="en-IN",report=()=>{}){
 stop();prior={text,locale,report};if(prefs.mute)return report("Voice muted.");
 if(!synth||typeof window.SpeechSynthesisUtterance!=="function")return report("Read aloud is not supported by this browser. The answer is available as text.");
 const cleaned=clean(text);if(!cleaned)return report("No text to read aloud.");
 // Stay within short utterances on Android; start synchronously inside the button gesture.
 const sentences=cleaned.match(/[^.!?।]+[.!?।]*/g)||[cleaned],chunks=[];
 for(const raw of sentences){let rest=raw.trim();while(rest.length>220){let at=rest.lastIndexOf(" ",220);if(at<40)at=220;chunks.push(rest.slice(0,at));rest=rest.slice(at).trim()}if(rest)chunks.push(rest)}
 const token=playing;let index=0,attempt=0,active=null;
 function next(){
  if(token!==playing)return;if(index>=chunks.length){clearWait();utterances=[];report("Finished reading aloud.");return}
  const list=voices(locale),preferred=list.find(v=>v.voiceURI===prefs.voices?.[locale])||list[0];
  const u=new window.SpeechSynthesisUtterance(chunks[index]);active=u;let started=false;
  // An empty voice list is common while Android loads its default engine.
  // Never reject a click just because getVoices() returned no entries.
  if(attempt===0&&preferred){u.voice=preferred;u.lang=preferred.lang}else u.lang=attempt>0&&normalize(locale).startsWith("en")?(normalize(window.navigator?.language).startsWith("en")?window.navigator.language:"en-US"):locale;
  u.rate=Number(prefs.rate);u.volume=Number(prefs.volume);u.pitch=1;
  const current=()=>token===playing&&active===u;
  function recover(error){
   if(!current())return;clearWait();active=null;
   if(started||attempt>=1){stop();report("Speech could not play on this device ("+error+"). Check media volume or use the written answer.");return}
   attempt++;try{synth.cancel()}catch{};next();
  }
  u.onstart=()=>{if(!current())return;started=true;clearWait();report("Reading aloud"+(preferred&&attempt===0?" · "+preferred.lang:"")+"…")};
  u.onend=()=>{if(!current())return;clearWait();active=null;index++;attempt=0;next()};
  u.onerror=e=>{if(current())recover(e.error||"speech error")};
  utterances=[u];report("Starting read aloud…");
  voiceListener=()=>{if(current()&&!started&&!preferred&&voices(locale).length&&attempt===0){clearWait();active=null;try{synth.cancel()}catch{};next()}};
  if(!preferred&&attempt===0)synth.addEventListener?.("voiceschanged",voiceListener);
  startTimer=setTimeout(()=>{if(current()&&!started)recover("voice did not start")},6000);
  try{synth.resume?.();synth.speak(u)}catch(e){recover(e.name||"speech error")}
 }
 next();
}
let testCapture=null,testWatch=null;function endTest(){testCapture?.destroy();testCapture=null;testWatch?.disconnect();testWatch=null;}
function settings(el,lang,report){endTest();if(!el)return;let locale=lang==="hi"?"hi-IN":"en-IN";el.innerHTML='<div class="nx-dialog-stack"><p>Device voices vary by operating system and browser. Indian voices are preferred when available; otherwise the browser’s default speech engine is tried. Speech availability depends on your device.</p><label>Language<select id="tg72VoiceLang" class="nx-select"><option value="en-IN">Indian English</option><option value="hi-IN">हिन्दी</option></select></label><label>Available voice<select class="nx-select" id="tg72VoiceChoice"></select></label><label>Speed <span id="tg72Rate"></span><input id="tg72Speed" type="range" min=".7" max="1.2" step=".02"></label><label>Volume <span id="tg72Vol"></span><input id="tg72Volume" type="range" min="0" max="1" step=".05"></label><label><input id="tg72Mute" type="checkbox"> Mute speech</label><div class="tg72-linkrow"><button id="tg72Preview" class="nx-btn primary">Preview voice</button><button id="tg72Replay" class="nx-btn">Replay last answer</button><button id="tg72Stop" class="nx-btn">Stop</button></div><p id="tg72VoiceStatus" role="status"></p><section class="tg81-voice-test"><b>Test microphone and transcription</b><p>Say a short fictional message. This tests speech recognition without submitting a rescue request.</p><div class="tg72-linkrow"><button id="tg81VoiceTest" class="nx-btn primary">Start microphone test</button><button id="tg81VoiceCancel" class="nx-btn">Cancel test</button></div><output id="tg81VoiceTranscript" aria-live="polite">Transcript will appear here.</output><p id="tg81VoiceTestStatus" role="status"></p></section></div>';const q=id=>el.querySelector("#"+id),notify=m=>{q("tg72VoiceStatus").textContent=m;report(m)};
function load(){const list=voices(locale);q("tg72VoiceChoice").innerHTML=list.length?list.map(v=>'<option value="'+E(v.voiceURI)+'">'+E(v.name+" · "+v.lang)+'</option>').join(""):'<option value="">Device default (automatic)</option>';const selected=prefs.voices?.[locale];if(list.some(v=>v.voiceURI===selected))q("tg72VoiceChoice").value=selected;q("tg72Preview").disabled=!synth}
q("tg72VoiceLang").value=locale;q("tg72VoiceLang").onchange=()=>{endTest();q("tg81VoiceTest").textContent="Start microphone test";locale=q("tg72VoiceLang").value;load()};q("tg72VoiceChoice").onchange=()=>{prefs.voices={...prefs.voices,[locale]:q("tg72VoiceChoice").value};save()};q("tg72Speed").value=prefs.rate;q("tg72Volume").value=prefs.volume;q("tg72Mute").checked=prefs.mute;const labels=()=>{q("tg72Rate").textContent=Number(prefs.rate).toFixed(2)+"×";q("tg72Vol").textContent=Math.round(prefs.volume*100)+"%"};labels();q("tg72Speed").oninput=()=>{prefs.rate=+q("tg72Speed").value;labels();save()};q("tg72Volume").oninput=()=>{prefs.volume=+q("tg72Volume").value;labels();save()};q("tg72Mute").onchange=()=>{prefs.mute=q("tg72Mute").checked;if(prefs.mute)stop();save()};q("tg72Preview").onclick=()=>speak(locale==="hi-IN"?"आप पटना या जलालपुर में हैं। चिकित्सा आपातकाल में 112 पर संपर्क करें। आधिकारिक निर्देशों का पालन करें।":"You are near Patna or Jalalpur. For a medical emergency, call 112. Follow official instructions.",locale,notify);q("tg72Replay").onclick=()=>prior?speak(prior.text,prior.locale,notify):notify("No speech to replay yet.");q("tg72Stop").onclick=stop;
q("tg81VoiceTest").onclick=()=>{if(testCapture?.active()){testCapture.toggle();return}if(!window.TGVoiceCapture){q("tg81VoiceTestStatus").textContent="Speech capture unavailable.";return}testCapture?.destroy();q("tg81VoiceTranscript").textContent="Listening for a test message…";testCapture=window.TGVoiceCapture.create({language:locale,localLanguage:locale.slice(0,2),onText:t=>{if(el.isConnected)q("tg81VoiceTranscript").textContent=t||"No speech recognized."},onState:(state,msg)=>{if(!el.isConnected)return;q("tg81VoiceTestStatus").textContent=msg||state;q("tg81VoiceTest").textContent=state==="listening"?"Finish recording":["opening","transcribing"].includes(state)?"Cancel":"Start microphone test";}});testCapture.start();testWatch?.disconnect();testWatch=new MutationObserver(()=>{if(!el.isConnected||el.closest("dialog")&&!el.closest("dialog").open)endTest()});testWatch.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["open"]});};
q("tg81VoiceCancel").onclick=()=>{endTest();q("tg81VoiceTest").textContent="Start microphone test";q("tg81VoiceTestStatus").textContent="Test cancelled.";};load();synth?.addEventListener("voiceschanged",()=>{if(el.isConnected)load()},{once:true});}
window.TGVoice72={speak,stop,settings,clean,voices};
})();
