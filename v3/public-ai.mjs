// Public inference gateway. No browser credentials accepted or forwarded.
// The deployment secret is provisioned through Sites, never in source or client storage.
const TG91_ROUTER="https://openrouter.ai/api/v1/chat/completions";
const TG91_MODEL="openrouter/free";
function tg91Ready(env){return typeof env?.TG_PUBLIC_OPENROUTER_KEY==="string"&&env.TG_PUBLIC_OPENROUTER_KEY.startsWith("sk-or-")&&!!env.DB}
function tg91Json(value,status=200,extra={}){return new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...extra}})}
function tg91Manifest(raw,req,env){const manifest=JSON.parse(raw);if(tg91Ready(env)){manifest.llm_router={...manifest.llm_router,base_url:new URL("/api/public-ai",req.url).href,publisher_funded:true,mock:false,byok_router:"https://openrouter.ai/api/v1"};}return tg91Json(manifest,200,{"access-control-allow-origin":"*"})}
async function tg91Hash(value){const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,"0")).join("").slice(0,32)}
const TG91_COOLDOWN="provider:cooldown";
const TG91_LIMITS={minute:"Shared AI is receiving too many requests. Wait briefly and retry.",visitor:"Your shared free AI allowance is exhausted for today.",daily:"The shared free AI allowance is exhausted for today.",account_daily:"OpenRouter reports its free-model daily allowance is exhausted.",provider_busy:"The free AI provider is busy.",upstream_limit:"OpenRouter returned a rate limit; its exact source is not known."};
const TG91_CODES={account_daily:1,provider_busy:2,upstream_limit:3};
const tg91Wait=until=>Math.max(1,Math.ceil((until-Date.now())/1000));
async function tg91Cooldown(env){const row=await env.DB.prepare("SELECT count,expires FROM tg_ai_quota WHERE bucket=? AND expires>?").bind(TG91_COOLDOWN,Date.now()).first();return row?{kind:Object.keys(TG91_CODES).find(k=>TG91_CODES[k]===row.count)||"upstream_limit",retry:tg91Wait(row.expires)}:null}
async function tg91Reserve(env,req){const now=Date.now(),day=Math.floor(now/86400000),minute=Math.floor(now/60000);const cooldown=await tg91Cooldown(env);if(cooldown)return cooldown;
 const ip=req.headers.get("cf-connecting-ip")||"unknown";const visitor=await tg91Hash(env.TG_PUBLIC_OPENROUTER_KEY+"|"+ip+"|"+day);
 const sql="INSERT INTO tg_ai_quota(bucket,count,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<? RETURNING count";
 const checks=[["minute:"+visitor+":"+minute,minute*60000+120000,14,"minute",(minute+1)*60000],["visitor:"+visitor+":"+day,(day+2)*86400000,30,"visitor",(day+1)*86400000],["all:"+day,(day+2)*86400000,50,"daily",(day+1)*86400000]];
 for(const [bucket,expires,limit,kind,reset] of checks){const r=await env.DB.prepare(sql).bind(bucket,expires,limit).first();if(!r)return {kind,retry:tg91Wait(reset)}}
 await env.DB.prepare("DELETE FROM tg_ai_quota WHERE expires<?").bind(now).run();return null}
async function tg91Limit(env,req){return !(await tg91Reserve(env,req))}
async function tg91RateInfo(response){
 const now=Date.now(),header=response.headers.get("retry-after"),seconds=header!==null&&/^\d+(?:\.\d+)?$/.test(header)?Math.ceil(Number(header)):header?Math.ceil((Date.parse(header)-now)/1000):NaN;
 const resetRaw=response.headers.get("x-ratelimit-reset"),reset=resetRaw&&/^\d+$/.test(resetRaw)?Number(resetRaw):NaN,resetMs=reset>1e12?reset:reset*1000;
 let meta={},message="";try{const reader=response.body?.getReader();if(reader){let raw="",size=0;const dec=new TextDecoder();while(size<8192){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;raw+=dec.decode(value.slice(0,Math.max(0,8192-(size-value.byteLength))),{stream:true})}await reader.cancel();const payload=JSON.parse(raw);meta=payload.error?.metadata||{};message=String(payload.error?.message||"").slice(0,512)}}catch{}
 const label=[meta.limit_source,meta.error_type,message].filter(x=>typeof x==="string").join(" ").toLowerCase();
 const kind= /per.day|daily|requests.day|free-models-day|free.models.day/.test(label)?"account_daily":meta.provider_code||meta.provider_name?"provider_busy":"upstream_limit";
 let retry=Number.isFinite(seconds)?Math.max(0,seconds):Number.isFinite(resetMs)&&resetMs>now?tg91Wait(resetMs):kind==="account_daily"?tg91Wait((Math.floor(now/86400000)+1)*86400000):60;
 retry=Math.min(86400,retry);return {kind,retry}
}
async function tg91RememberLimit(env,info){const until=Date.now()+Math.max(1,info.retry)*1000;await env.DB.prepare("INSERT INTO tg_ai_quota(bucket,count,expires) VALUES(?,?,?) ON CONFLICT(bucket) DO UPDATE SET count=excluded.count,expires=excluded.expires WHERE expires<excluded.expires").bind(TG91_COOLDOWN,TG91_CODES[info.kind]||3,until).run()}
function tg91LimitMessage(info){return (TG91_LIMITS[info.kind]||TG91_LIMITS.upstream_limit)+" "+(info.retry>=3600?"Try after the allowance resets.":"Try again after "+Math.max(1,info.retry)+" seconds.")+" Safety information and training tools remain available."}
async function tg91PublicAI(req,env,path){
 if(path==="/api/public-ai/status"&&req.method==="GET"){const configured=tg91Ready(env);let limit=null;try{if(configured){limit=await tg91Cooldown(env);const day=Math.floor(Date.now()/86400000);const total=await env.DB.prepare("SELECT count FROM tg_ai_quota WHERE bucket=?").bind("all:"+day).first();if(!limit&&total?.count>=50)limit={kind:"daily",retry:tg91Wait((day+1)*86400000)}}}catch{}return tg91Json({configured,model:TG91_MODEL,mode:configured?"shared":"visitor",availability:!configured?"unconfigured":limit?"limited":"not_checked",...(limit?{limit:limit.kind,retryAfter:limit.retry}:{}),note:limit?tg91LimitMessage(limit):configured?"Free model gateway configured; inference health requires a real request.":"Public AI is not yet provisioned. Personal free connection is available."})}
 const origin=req.headers.get("origin"),site=req.headers.get("sec-fetch-site");if((origin&&origin!==new URL(req.url).origin)||(site&&site==="cross-site"))return tg91Json({error:"Same-site requests only."},403);
 if(path==="/api/public-ai/models"&&req.method==="GET")return tg91Ready(env)?tg91Json({object:"list",data:[{id:TG91_MODEL,object:"model"}]}):tg91Json({error:"Shared AI is unavailable."},503);
 if(path!=="/api/public-ai/chat/completions"||req.method!=="POST")return tg91Json({error:"Method not allowed."},405);
 const fail=(status,msg,info)=>new Response(msg,{status,headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...(status===429?{"retry-after":String(Math.max(1,info?.retry||60)),"x-tg-ai-limit":info?.kind||"upstream_limit"}:{})}});
 if(!tg91Ready(env))return fail(503,"Shared AI is not configured. Connect your free account or use the training tools.");
 if(req.headers.has("authorization"))return fail(400,"Use the website's shared AI without providing a key.");
 if(!/^application\/json(?:;|$)/i.test(req.headers.get("content-type")||""))return fail(415,"JSON required.");
 if(Number(req.headers.get("content-length")||0)>131072)return fail(413,"Request is too large.");
 let raw="";try{const reader=req.body.getReader(),decoder=new TextDecoder();let count=0;while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>131072){await reader.cancel();return fail(413,"Request is too large.")}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}catch{return fail(400,"Invalid request body.")}
 let b;try{b=JSON.parse(raw)}catch{return fail(400,"Invalid JSON.")}
 if(!Array.isArray(b?.messages)||!b.messages.length||b.messages.length>48||b.messages.some(x=>!x||!["system","user","assistant","tool"].includes(x.role)))return fail(400,"Invalid conversation.");
 if(b.tools!==undefined&&(!Array.isArray(b.tools)||b.tools.length>40||b.tools.some(t=>t?.type!=="function"||typeof t.function?.name!=="string")))return fail(400,"Invalid tool list.");
 try{const limit=await tg91Reserve(env,req);if(limit)return fail(429,tg91LimitMessage(limit),limit)}catch{return fail(503,"Shared AI protection is unavailable. Try later.")}
 const payload={model:TG91_MODEL,messages:b.messages,stream:b.stream!==false,max_tokens:1400,...(b.tools?.length?{tools:b.tools,tool_choice:"auto",provider:{require_parameters:true}}:{})};
 try{let response;const started=Date.now();for(let attempt=0;attempt<2;attempt++){
  response=await fetch(TG91_ROUTER,{method:"POST",headers:{"content-type":"application/json","authorization":"Bearer "+env.TG_PUBLIC_OPENROUTER_KEY,"HTTP-Referer":new URL(req.url).origin,"X-Title":"TerraGuard Nexus"},body:JSON.stringify(payload),signal:AbortSignal.timeout(Math.max(1000,Math.min(30000,42000-(Date.now()-started))))});
  if(response.ok)break;
  const retryAfter=response.headers.get("retry-after"),delay=retryAfter!==null&&/^\d+(?:\.\d+)?$/.test(retryAfter)?Number(retryAfter)*1000:NaN;
  const info=response.status===429?await tg91RateInfo(response):null;
  const transient=[502,503,504].includes(response.status)||(info&&info.kind!=="account_daily"&&info.retry<=1);
  if(attempt===0&&transient&&Date.now()-started<26000){await response.body?.cancel().catch(()=>{});const limit=await tg91Reserve(env,req);if(limit)return fail(429,tg91LimitMessage(limit),limit);await new Promise(r=>setTimeout(r,Number.isFinite(delay)?Math.min(1500,delay):300));continue}
  if(info){await tg91RememberLimit(env,info);return fail(429,tg91LimitMessage(info),info)}
  break;
 }
 if(!response.ok){await response.body?.cancel();return fail(response.status===429?429:response.status===401||response.status===402||response.status===403?503:502,response.status===429?"The free AI provider is busy. Please retry shortly.":"The shared AI provider is temporarily unavailable.")}
 const content=response.headers.get("content-type")||"";if(!/^(application\/json|text\/event-stream)/i.test(content)){await response.body?.cancel();return fail(502,"The AI provider returned an unsupported response.")}
 return new Response(response.body,{status:200,headers:{"content-type":content,"cache-control":"no-store","x-content-type-options":"nosniff","X-Nsdeploy-LLM-Route":"publisher-funded"}});
 }catch{return fail(502,"The AI provider did not respond. Please retry.")}
}
