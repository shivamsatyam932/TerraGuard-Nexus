import {test} from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import {localDb} from "../v3/local-db.mjs";
import {registerWorkspaceActions} from "../v3/public/workspace-actions82.js";
const actions=[];registerWorkspaceActions({register:a=>actions.push(a)});
const route=actions.find(a=>a.name==="compare_citizen_routes").execute;
test("named destination uses geocoder and routing tools; ambiguous matches do not route; consent enforced",async()=>{
 const orig=globalThis.fetch;let calls=[],shown;
 globalThis.location={origin:"https://test.invalid"};globalThis.TG82Consent=()=>true;
 globalThis.TG72={agentContext:()=>({role:"citizen",location:{lat:25.77,lon:84.74,name:"Chapra"}})};
 globalThis.TG92ShowRoutes=x=>shown=x;
 globalThis.fetch=async(url,opts)=>{calls.push(url.pathname);if(url.pathname==="/api/search")return Response.json(url.searchParams.get("q")==="Patna"?[{name:"Patna, Bihar",lat:25.5941,lon:85.1376}]:[{name:"Springfield, A",lat:22,lon:80},{name:"Springfield, B",lat:23,lon:81}]);assert.deepEqual(JSON.parse(opts.body).destination,{lat:25.5941,lon:85.1376});return Response.json({routes:[{distance:63200,duration:5400}],source:"fixture"})};
 try{const a=await route({destinationName:"Patna"});assert.equal(a.ok,true);assert.equal(a.alternatives[0].km,63.2);assert.equal(shown.destination,"Patna, Bihar");assert.deepEqual(calls,["/api/search","/api/route"]);const b=await route({destinationName:"Springfield"});assert.equal(b.ok,false);assert.equal(b.choices.length,2);globalThis.TG82Consent=()=>false;assert.equal((await route({destinationName:"Patna"})).ok,false);assert.equal(calls.length,3)}finally{globalThis.fetch=orig;delete globalThis.location;delete globalThis.TG82Consent;delete globalThis.TG72;delete globalThis.TG92ShowRoutes}
});
test("shared-provider contract: three validated model calls with prior outputs, plus explicit command approval and rescue status progression",async()=>{
 const DB=localDb(),key="sk-or-fixture-not-real",env={DB,TG_PUBLIC_OPENROUTER_KEY:key},orig=globalThis.fetch,seen=[];
 const call=async(path,b)=>{const r=await worker.fetch(new Request("https://fixture.test/api/ops/"+path,{method:"POST",headers:{"content-type":"application/json",origin:"https://fixture.test"},body:JSON.stringify(b)}),env,{});return {status:r.status,data:await r.json()}};
 globalThis.fetch=async(url,opt)=>{assert.equal(url,"https://openrouter.ai/api/v1/chat/completions");assert.equal(opt.headers.authorization,"Bearer "+key);const body=JSON.parse(opt.body),name=body.tool_choice.function.name;assert.equal(body.model,"openrouter/free");assert.equal(JSON.parse(body.messages[1].content).previousAgentResults.length,seen.length);seen.push(name);return Response.json({choices:[{message:{tool_calls:[{function:{name,arguments:JSON.stringify({summary:"Fixture "+name,clarification:"Check facts"})}}]}}]})};
 try{const c=(await call("create",{})).data.codes,other=(await call("create",{})).data.codes;const report=await call("direct",{code:c.citizen,requestId:crypto.randomUUID(),message:"Fictional flood: three people trapped",lat:25.5941,lon:85.1376,source:"search",consent:true,modelConsent:true});assert.equal(report.status,201);assert.deepEqual(seen,["interpret_report","recommend_assignment","prepare_mission"]);const id=report.data.id;const s=(await call("snapshot",{code:c.command})).data;assert.equal(s.incidents[0].state,"new");assert.equal(s.messages.filter(m=>m.role.includes("AI · proposal")).length,3);assert.equal((await call("snapshot",{code:other.command})).data.incidents.length,0);assert.equal((await call("transition",{code:c.citizen,id,action:"assign",version:0,team:"Team A"})).status,403);for(const [i,action] of ["assign","accept","enroute","assist","finish"].entries()){assert.equal((await call("transition",{code:i===0?c.command:c.rescue,id,action,version:i,team:"Team A"})).status,200)}assert.equal((await call("snapshot",{code:c.citizen})).data.incidents[0].state,"resolved");assert.equal(seen.length,3)}finally{globalThis.fetch=orig;DB.close()}
});
