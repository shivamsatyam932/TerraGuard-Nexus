// Public inference gateway. No browser credentials accepted or forwarded.
// The deployment secret is provisioned through Sites, never in source or client storage.
const TG91_ROUTER="https://openrouter.ai/api/v1/chat/completions";
const TG91_MODEL="openrouter/free";
function tg91Ready(env){return typeof env?.TG_PUBLIC_OPENROUTER_KEY==="string"&&env.TG_PUBLIC_OPENROUTER_KEY.startsWith("sk-or-")&&!!env.DB}
function tg91Json(value,status=200,extra={}){return new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...extra}})}
function tg91Manifest(raw,req,env){const manifest=JSON.parse(raw);if(tg91Ready(env)){manifest.llm_router={...manifest.llm_router,base_url:new URL("/api/public-ai",req.url).href,publisher_funded:true,mock:false,byok_router:"https://openrouter.ai/api/v1"};}return tg91Json(manifest,200,{"access-control-allow-origin":"*"})}
async function tg91Hash(value){const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,"0")).join("").slice(0,32)}
async function tg91Limit(env,req){const now=Date.now(),day=Math.floor(now/86400000),minute=Math.floor(now/60000);const ip=req.headers.get("cf-connecting-ip")||"unknown";const visitor=await tg91Hash(env.TG_PUBLIC_OPENROUTER_KEY+"|"+ip+"|"+day);
 const sql="INSERT INTO tg_ai_quota(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<? RETURNING count";
 const checks=[["minute:"+visitor+":"+minute,minute*60000+120000,14],["visitor:"+visitor+":"+day,(day+2)*86400000,30],["all:"+day,(day+2)*86400000,50]];
 // Atomic per-bucket increment. No prompt, raw IP, credential, or visitor content is persisted.
 for(const [bucket,expires,limit] of checks){const r=await env.DB.prepare(sql).bind(bucket,expires,limit).first();if(!r)return false}
 await env.DB.prepare("DELETE FROM tg_ai_quota WHERE expires<?").bind(now).run();return true}
async function tg91PublicAI(req,env,path){
 if(path==="/api/public-ai/status"&&req.method==="GET")return tg91Json({configured:tg91Ready(env),model:TG91_MODEL,mode:tg91Ready(env)?"shared":"visitor",note:tg91Ready(env)?"Free model gateway configured; inference health requires a real request.":"Public AI is not yet provisioned. Personal free connection is available."});
 const origin=req.headers.get("origin"),site=req.headers.get("sec-fetch-site");if((origin&&origin!==new URL(req.url).origin)||(site&&site==="cross-site"))return tg91Json({error:"Same-site requests only."},403);
 if(path==="/api/public-ai/models"&&req.method==="GET")return tg91Ready(env)?tg91Json({object:"list",data:[{id:TG91_MODEL,object:"model"}]}):tg91Json({error:"Shared AI is unavailable."},503);
 if(path!=="/api/public-ai/chat/completions"||req.method!=="POST")return tg91Json({error:"Method not allowed."},405);
 const fail=(status,msg)=>new Response(msg,{status,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...(status===429?{"retry-after":"60"}:{})}});
 if(!tg91Ready(env))return fail(503,"Shared AI is not configured. Connect your free account or use the training tools.");
 if(req.headers.has("authorization"))return fail(400,"Use the website's shared AI without providing a key.");
 if(!/^application\/json(?:;|$)/i.test(req.headers.get("content-type")||""))return fail(415,"JSON required.");
 if(Number(req.headers.get("content-length")||0)>131072)return fail(413,"Request is too large.");
 let raw="";try{const reader=req.body.getReader(),decoder=new TextDecoder();let count=0;while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>131072){await reader.cancel();return fail(413,"Request is too large.")}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}catch{return fail(400,"Invalid request body.")}
 let b;try{b=JSON.parse(raw)}catch{return fail(400,"Invalid JSON.")}
 if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>48||b.messages.some(x=>!x||!["system","user","assistant","tool"].includes(x.role)))return fail(400,"Invalid conversation.");
 if(b.tools!==undefined&&(!Array.isArray(b.tools)||b.tools.length>40||b.tools.some(t=>t?.type!=="function"||typeof t.function?.name!=="string")))return fail(400,"Invalid tool list.");
 try{if(!await tg91Limit(env,req))return fail(429,"The shared free AI allowance is temporarily exhausted. Try later or connect your own free account.")}catch{return fail(503,"Shared AI protection is unavailable. Try later.")}
 const payload={model:TG91_MODEL,messages:b.messages,stream:b.stream!==false,max_tokens:1400,...(b.tools?.length?{tools:b.tools,tool_choice:"auto",provider:{require_parameters:true}}:{})};
 try{let response;const started=Date.now();for(let attempt=0;attempt<2;attempt++){
  response=await fetch(TG91_ROUTER,{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+env.TG_PUBLIC_OPENROUTER_KEY,"HTTP-Referer":new URL(req.url).origin,"X-Title":"TerraGuard Nexus"},body:JSON.stringify(payload),signal:AbortSignal.timeout(Math.max(1000,Math.min(30000,42000-(Date.now()-started))))});
  if(response.ok)break;
  const retryAfter=response.headers.get("retry-after"),delay=retryAfter!==null&&/^\d+(?:\.\d+)?$/.test(retryAfter)?Number(retryAfter)*1000:NaN;
  const transient=[502,503,504].includes(response.status)||(response.status===429&&Number.isFinite(delay)&&delay<=1500);
  if(attempt===0&&transient&&Date.now()-started<26000){await response.body?.cancel();if(!await tg91Limit(env,req))return fail(429,"The shared free AI allowance is temporarily exhausted. Try later.");await new Promise(r=>setTimeout(r,Number.isFinite(delay)?Math.min(1500,delay):300));continue}
  break;
 }
 if(!response.ok){await response.body?.cancel();return fail(response.status===429?429:response.status===401||response.status===402||response.status===403?503:502,response.status===429?"The free AI provider is busy. Please retry shortly.":"The shared AI provider is temporarily unavailable.")}
 const content=response.headers.get("content-type")||"";if(!/^(application\/json|text\/event-stream)/i.test(content)){await response.body?.cancel();return fail(502,"The AI provider returned an unsupported response.")}
 return new Response(response.body,{status:200,headers:{"content-type":content,"cache-control":"no-store","x-content-type-options":"nosniff","X-Nsdeploy-LLM-Route":"publisher-funded"}});
 }catch{return fail(502,"The AI provider did not respond. Please retry.")}
}
