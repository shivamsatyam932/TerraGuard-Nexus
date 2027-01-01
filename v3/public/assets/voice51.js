/* Separate, testable audio preparation and browser capability detection. No audio upload. */
(function(root){
"use strict";
const MAX_SECONDS=30,MAX_BYTES=20*1024*1024;
function prepare(channels,sampleRate){
 if(!Array.isArray(channels)||!channels.length||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)throw Error("Invalid audio format.");
 const size=channels[0].length;
 if(channels.some(c=>c.length!==size)||size/sampleRate>MAX_SECONDS+.1||size/sampleRate<.2)throw Error("Use a recording between 0.2 and 30 seconds.");
 const out=new Float32Array(Math.floor(size*16000/sampleRate));let power=0;
 for(let i=0;i<out.length;i++){const at=i*sampleRate/16000,lo=Math.floor(at),hi=Math.min(lo+1,size-1),r=at-lo;let v=0;for(const c of channels)v+=(c[lo]*(1-r)+c[hi]*r)/channels.length;out[i]=Math.max(-1,Math.min(1,v));power+=out[i]**2}
 if(!Number.isFinite(power)||Math.sqrt(power/out.length)<.0015)throw Error("No audible speech detected. Try again closer to the microphone.");
 return out;
}
async function decode(blob){
 if(!blob?.size||blob.size>MAX_BYTES)throw Error("Choose an audio file under 20 MB.");
 const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)throw Error("Audio decoding is unavailable in this browser.");
 const ctx=new Audio();try{const b=await ctx.decodeAudioData(await blob.arrayBuffer());return prepare(Array.from({length:b.numberOfChannels},(_,i)=>b.getChannelData(i)),b.sampleRate)}finally{await ctx.close().catch(()=>{})}
}
function language(code){return ({en:"english",hi:"hindi",bn:"bengali",mr:"marathi",ta:"tamil",te:"telugu",kn:"kannada",gu:"gujarati",ml:"malayalam",pa:"punjabi",ur:"urdu",as:"assamese"})[String(code).toLowerCase().split("-")[0]]||null}
function recognitionError(code){return ({"not-allowed":"Microphone permission denied. Allow microphone access for this site in browser settings.","service-not-allowed":"The browser speech service is disabled or unsupported.","audio-capture":"No microphone is available. Check microphone permission in your browser and phone or computer settings.","network":"The browser speech service could not connect.","no-speech":"No speech detected. Try again.","aborted":"Cancelled.","language-not-supported":"This language is unavailable in the browser speech service."})[code]||"Browser speech service failed."}
function capabilities(){return {native:!!(root.SpeechRecognition||root.webkitSpeechRecognition),record:!!(root.isSecureContext&&root.navigator?.mediaDevices?.getUserMedia&&root.MediaRecorder),local:!!(root.Worker&&root.WebAssembly&&(root.AudioContext||root.webkitAudioContext))}}
root.TGVoice={prepare,decode,language,recognitionError,capabilities,MAX_SECONDS,MAX_BYTES};
})(typeof window!=="undefined"?window:globalThis);
