// One-tap, bounded speech capture. No microphone access until explicit start.
(function(root){
"use strict";
// RMS gate: adaptive noise floor, require speech before completing on silence.
function silenceGate({silenceMs=1400,minSpeechMs=250}={}){
 let noise=.008,voice=0,lastVoice=null,last=null;
 return (rms,now)=>{const dt=last===null?0:Math.min(250,Math.max(0,now-last));last=now;
 const threshold=Math.max(.014,noise*2.8);
 if(rms>threshold){voice+=dt;lastVoice=now}else if(voice<minSpeechMs)noise=.96*noise+.04*Math.min(rms,.035);
 return voice>=minSpeechMs&&lastVoice!==null&&now-lastVoice>=silenceMs;
 };
}
function create({env=root,language="en-IN",localLanguage=null,deviceId="",onState=()=>{},onText=()=>{}}={}){
 let session=null,worker=null,forceLocal=!!deviceId;
 const alive=s=>session===s;
 const stopTracks=s=>s.stream?.getTracks().forEach(t=>t.stop());
 function stopMeter(s){clearInterval(s.meter);s.meter=null;s.audioContext?.close?.().catch(()=>{});s.audioContext=null}
 function release(s){stopMeter(s);clearTimeout(s.timer);clearTimeout(s.deadline);stopTracks(s);if(s.recognition){s.recognition.onstart=s.recognition.onresult=s.recognition.onerror=s.recognition.onend=null;try{s.recognition.abort()}catch{}}if(s.recorder?.state==="recording"){s.recorder.onstop=null;try{s.recorder.stop()}catch{}}}
 function end(s,state,message=""){if(!alive(s))return;session=null;release(s);onState(state,message)}
 function cancel(){if(!session)return;const s=session;session=null;release(s);if(worker){worker.terminate();worker=null}onState("idle","")}
 function fail(s,message){if(worker&&s.stage==="transcribing"){worker.terminate();worker=null}end(s,"error",message)}
 async function transcribe(s,blob){
  if(!alive(s))return;stopMeter(s);stopTracks(s);s.stage="transcribing";onState("transcribing","Preparing speech transcription. The first use may download a model…");
  try{
   const samples=await env.TGVoice.decode(blob);if(!alive(s))return;
   if(!worker)worker=new env.Worker("/assets/voice-worker51.js?v=5.8.0",{type:"module"});
   worker.onmessage=({data:m})=>{if(!alive(s))return;if(m.state==="progress")onState("transcribing",m.message+(Number.isFinite(m.percent)?" "+m.percent+"%":""));else if(m.state==="transcript"){onText(String(m.text||""));end(s,"ready","")}else if(m.state==="error")fail(s,"Speech transcription failed. Check your connection or use your keyboard’s microphone.")};
   worker.onerror=()=>fail(s,"Speech transcription could not load. Use your phone keyboard’s microphone if available, or type your question.");
   s.timer=setTimeout(()=>fail(s,"Speech transcription timed out. Try again or type your question."),180000);
   worker.postMessage({type:"transcribe",samples,language:localLanguage},[samples.buffer]);
  }catch(e){fail(s,e.message||"Speech transcription failed.")}
 }
 async function record(s){
  if(!alive(s))return;
  s.stage="opening";onState("opening","Allow microphone access to speak.");
  if(!env.navigator?.mediaDevices?.getUserMedia||!env.MediaRecorder||!env.Worker){fail(s,"Microphone recording is unavailable in this browser. Use your phone keyboard’s microphone if available, or type your question.");return}
  try{
   const stream=await env.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(deviceId?{deviceId:{exact:deviceId}}:{})}});if(!alive(s)){stream.getTracks().forEach(t=>t.stop());return} s.stream=stream;
   const rec=new env.MediaRecorder(stream),parts=[];s.recorder=rec;
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
   rec.onerror=()=>fail(s,"Recording failed. Check your microphone.");
   rec.onstop=()=>{clearTimeout(s.timer);if(alive(s))transcribe(s,new Blob(parts,{type:rec.mimeType||parts[0]?.type||"audio/webm"}))};
   rec.start();s.stage="listening";onState("listening","Listening… finish speaking or tap Stop.");
   // Optional Web Audio silence detection; native recognition handles its own end-of-speech.
   try{const AC=env.AudioContext||env.webkitAudioContext;if(AC){const ctx=s.audioContext=new AC(),an=ctx.createAnalyser();an.fftSize=1024;ctx.createMediaStreamSource(stream).connect(an);ctx.resume?.().catch(()=>{});const data=new Float32Array(an.fftSize),gate=silenceGate();s.meter=setInterval(()=>{if(!alive(s)||rec.state!=="recording")return;an.getFloatTimeDomainData(data);const rms=Math.sqrt(data.reduce((a,x)=>a+x*x,0)/data.length);if(gate(rms,Date.now()))rec.stop()},100)}}catch{}
   s.timer=setTimeout(()=>{if(alive(s)&&rec.state==="recording")rec.stop()},20000);
  }catch(e){fail(s,env.TGVoice.recognitionError(e.name==="NotAllowedError"||e.name==="SecurityError"?"not-allowed":"audio-capture"))}
 }
 function start(){
  if(session)return;const s=session={stage:"opening"};onState("opening","Starting microphone…");
  const SR=env.SpeechRecognition||env.webkitSpeechRecognition;
  if(forceLocal||!SR||env.navigator?.brave){record(s);return}
  let r;try{
   r=new SR();s.recognition=r;r.lang=language;r.interimResults=true;r.continuous=false;
   r.onstart=()=>{if(alive(s)){s.stage="listening";onState("listening","Listening…")}};
   r.onresult=e=>{if(!alive(s))return;let final="",interim="";for(let i=0;i<e.results.length;i++){const text=e.results[i][0]?.transcript||"";if(e.results[i].isFinal)final+=text+" ";else interim+=text+" "}if(final.trim()){s.final=final.trim();onText(s.final)}else if(interim.trim())onState("listening",interim.trim())};
   r.onerror=e=>{if(!alive(s))return;if(["network","service-not-allowed","language-not-supported"].includes(e.error)){clearTimeout(s.timer);r.onstart=r.onresult=r.onerror=r.onend=null;try{r.abort()}catch{}s.recognition=null;forceLocal=true;record(s)}else fail(s,env.TGVoice.recognitionError(e.error))};
   r.onend=()=>{if(alive(s))end(s,s.final?"ready":"error",s.final?"":"No speech detected. Tap the microphone and try again.")};
   r.start();s.timer=setTimeout(()=>{if(alive(s))fail(s,"Speech recognition timed out. Tap to try again.")},25000)
  }catch(e){if(r){r.onstart=r.onresult=r.onerror=r.onend=null;try{r.abort()}catch{}}s.recognition=null;forceLocal=true;record(s)}
 }
 function toggle(){if(!session){start();return}const s=session;if(s.stage==="listening"){if(s.recorder?.state==="recording"){s.stage="transcribing";onState("transcribing","Transcribing your question…");s.recorder.stop()}else if(s.recognition){s.stage="transcribing";onState("transcribing","Finishing speech…");try{s.recognition.stop()}catch{cancel()}}else cancel()}else cancel()}
 function destroy(){cancel();if(worker){worker.terminate();worker=null}}
 return {start,toggle,cancel,destroy,active:()=>!!session};
}
root.TGVoiceCapture={create,silenceGate};
})(typeof window!=="undefined"?window:globalThis);
