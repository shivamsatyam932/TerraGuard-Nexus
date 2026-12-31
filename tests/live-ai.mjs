// Optional genuine read-only smoke through the deployed public gateway.
// No credentials read or printed. Never run against paid model routing.
import assert from "node:assert/strict";
import {registerActions} from "../v3/public/site-actions.js";
const base=new URL(process.argv.slice(2).find(x=>!x.startsWith("--"))||"https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site");
assert.equal(base.protocol,"https:");
const url=p=>new URL(p,base.origin);
const status=await fetch(url("/api/public-ai/status"),{signal:AbortSignal.timeout(15000)}).then(r=>r.json());
if(!status.configured||status.model!=="openrouter/free"){console.log("BLOCKED: shared free-model gateway is not configured.");process.exit(2)}
if(!process.argv.includes("--live")){console.log("Gateway configured; pass --live to make two free-model requests. Model health is not yet verified.");process.exit(2)}
const defs=[];registerActions({register:a=>defs.push(a)});const action=defs.find(a=>a.name==="read_scenarios");
const name="website_"+action.name,tools=[{type:"function",function:{name,description:action.description,parameters:action.inputSchema}}];
const messages=[{role:"system",content:"Use the available website tool to answer the fictional training question. Never invent scenario facts. After its result, summarize only that evidence."},{role:"user",content:"Which fictional geographic training scenarios are available on TerraGuard? Please retrieve them."}];
async function turn(){
 const r=await fetch(url("/api/public-ai/chat/completions"),{method:"POST",headers:{"content-type":"application/json",origin:base.origin},body:JSON.stringify({model:"openrouter/free",messages,stream:false,tools}),signal:AbortSignal.timeout(50000)});
 if(!r.ok)throw Error("Gateway returned HTTP "+r.status);return r.json();
}
try{
 const first=await turn(),m=first.choices?.[0]?.message,c=m?.tool_calls;
 assert.ok(c?.length===1&&c[0].function.name===name,"Model did not dynamically select the read-only capability.");
 assert.deepEqual(JSON.parse(c[0].function.arguments),{});
 const result=await action.execute({});assert.equal(result.length,4);
 messages.push({role:"assistant",content:m.content??null,tool_calls:c},{role:"tool",tool_call_id:c[0].id,content:JSON.stringify(result)});
 const second=await turn();assert.ok(second.choices?.[0]?.message?.content?.trim(),"No grounded final answer.");
 console.log(JSON.stringify({status:"PASS",providerModels:[first.model,second.model],tool:name,toolResultCount:result.length,response:second.choices[0].message.content,scope:"Genuine shared model + local executable read-only tool contract. Browser multi-agent and other actions still require independent acceptance."},null,2));
}catch(e){console.error("FAILED:",e.message);process.exitCode=1}
