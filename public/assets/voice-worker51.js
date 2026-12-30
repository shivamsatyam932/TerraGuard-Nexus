// In-browser multilingual ASR. Audio stays in this browser worker.
let modelPromise,working=false;
const status=(state,data={})=>self.postMessage({state,...data});
async function prepare(){
 if(!modelPromise){
  modelPromise=(async()=>{
   status("progress",{message:"Loading transcription runtime…"});
   const {pipeline,env}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
   env.allowLocalModels=false;env.useBrowserCache=true;env.backends.onnx.wasm.numThreads=1;
   return pipeline("automatic-speech-recognition","onnx-community/whisper-base",{device:"wasm",dtype:"q8",progress_callback:p=>{if(p.status==="progress"&&Number.isFinite(p.progress))status("progress",{message:"Downloading "+String(p.file||"model").split("/").pop(),percent:Math.floor(p.progress)});else if(p.status==="initiate")status("progress",{message:"Preparing transcription model…"})}});
  })().catch(e=>{modelPromise=null;throw e});
 }
 return modelPromise;
}
self.onmessage=async({data:m})=>{
 if(working)return;
 working=true;
 try{
  const transcriber=await prepare();
  if(m.type==="prepare"){status("ready");return;}
  if(m.type==="transcribe"){
   status("progress",{message:"Transcribing locally with Whisper Base…"});
   const options={task:"transcribe",return_timestamps:false,chunk_length_s:30,stride_length_s:0};
   if(m.language)options.language=m.language;
   const r=await transcriber(m.samples,options),text=String(r.text||"").trim();
   if(!text)throw Error("No words were recognized.");
   status("transcript",{text});
  }
 }catch(e){status("error",{message:String(e?.message||"Model could not load").slice(0,200)})}finally{working=false}
};
