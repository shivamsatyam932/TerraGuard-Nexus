import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "../dist/server/index.js";
import {localDb} from "../v3/local-db.mjs";
import {registerActions} from "../v3/public/site-actions.js";
import {checkSchema,validateData} from "../v3/public/runtime/actions.js";
import {selectExercise,setAgentConsent,getFormDraft,act,readExercise,applyProposal} from "../v3/public/mission-state.js";
import {connectShared,sharedConsent,disconnectShared,sharedView} from "../v3/public/shared-agentic.js";
const defs=new Map();registerActions({register:a=>defs.set(a.name,a)});
const call=(n,args={})=>{const d=defs.get(n);assert.ok(d,n);checkSchema(d.inputSchema);validateData(d.inputSchema,args);return d.execute(args)};
const base="https://fixture.test";
const api=async(db,path,body)=>{const r=await worker.fetch(new Request(base+"/api/ops/"+path,{method:"POST",headers:{"content-type":"application/json",origin:base},body:JSON.stringify(body)}),{DB:db},{});return {status:r.status,data:await r.json()}};
const report=(db,c,people=6,hazard="flood")=>api(db,"report",{code:c.citizen,requestId:crypto.randomUUID(),city:"patna",hazard,people,severity:4,message:"Fictional report only."});
test("25-action direct execution matrix with real local state, SQL and explicit dependency fixtures (not live model)",async t=>{
 const DB=localDb(),orig=globalThis.fetch,seen=new Set(),codes=(await api(DB,"create",{})).data.codes,id=(await report(DB,codes)).data.id;
 let role="citizen",consent=true,page="overview",staged,shown,focus,filter,point={lat:25.5941,lon:85.1376,name:"Patna"};
 const snapshot=()=>api(DB,"snapshot",{code:codes[role]}).then(x=>({ok:true,...x.data}));
 globalThis.location={origin:base};globalThis.TG82Consent=()=>consent;
 globalThis.TG72={agentContext:()=>({role,page,language:"en",location:point}),agentNavigate:s=>(page=s,true),agentDraft:()=>({text:"Six people need fictional assistance",language:"en"}),agentFocusIncident:i=>(focus=i,i===id)};
 globalThis.TGOps59={agentSnapshot:snapshot,agentRecommend:i=>api(DB,"recommend",{code:codes[role],id:i}).then(x=>({ok:x.status===200,...x.data})),agentMapFilters:()=>({ok:true,cities:["patna"],states:["new"],hazards:["flood"]}),agentFilterMap:p=>(filter=p,{ok:true,matched:1})};
 globalThis.TG82Stage=p=>(staged=p,{ok:true});globalThis.TG92ShowRoutes=p=>{shown=p};
 globalThis.fetch=async(url,opts={})=>{
   const u=new URL(url,base);
   if(u.pathname.startsWith("/api/ops/"))return worker.fetch(new Request(u,{...opts,headers:{"content-type":"application/json",origin:base}}),{DB},{});
   if(u.pathname==="/agentic-route-archive.json")return Response.json(JSON.parse(fs.readFileSync(new URL("../v3/public/agentic-route-archive.json",import.meta.url))));
   if(u.pathname==="/api/environment")return Response.json({weather:{temperature_2m:18,time:"fixture"},air:{us_aqi:50},source:{weather:"fixture"},availability:{weather:true}});
   if(u.pathname==="/api/alerts")return Response.json({official:{coverage:"fixture only"},events:[]});
   if(u.pathname==="/api/places")return Response.json({places:[{name:"Mapped fixture hospital"}]});
   if(u.pathname==="/api/search")return Response.json([{name:"Patna, Bihar",lat:25.5941,lon:85.1376}]);
   if(u.pathname==="/api/route")return Response.json({routes:[{distance:1200,duration:180}],source:"fixture"});
   throw Error("unexpected fetch "+u.pathname)
 };
 const step=async(n,params,verify)=>{await t.test(n,async()=>{const value=await call(n,params);verify(value);seen.add(n)})};
 try{
  selectExercise("chapra");setAgentConsent(true);
  await step("read_scenarios",{},r=>assert.equal(r.length,4));
  await step("read_report_draft",{},r=>assert.equal(r.ok,true));
  const draft=getFormDraft();
  await step("propose_report_fields",{expectedVersion:draft.version,people:12,urgency:5,hazard:"flood",explanation:"Fictional stated count"},r=>assert.equal(r.proposal.people,12));
  applyProposal();act("report",getFormDraft());
  await step("read_exercise",{},r=>assert.equal(r.status,"reported"));
  await step("compute_allocation",{scenarioId:"chapra",people:40,urgency:5,hazard:"flood"},r=>assert.equal(r.unallocatedPeople,14));
  await step("draft_exercise_plan",{scenarioId:"chapra",people:12,urgency:5,hazard:"flood",expectedRevision:readExercise().revision},r=>assert.equal(r.state.status,"planned"));
  await step("propose_command_review",{expectedRevision:readExercise().revision,note:"Verify fictional capacity."},r=>assert.equal(r.ok,true));
  await step("compare_routes",{scenarioId:"chapra"},r=>assert.ok(r.routes.length>0));
  await step("map_handoff",{scenarioId:"chapra"},r=>assert.equal(new URL(r.url).hostname,"www.google.com"));
  await connectShared(codes.command);sharedConsent(true);
  await step("read_shared_incidents",{},r=>assert.equal(r.incidents[0].id,id));
  await step("get_shared_recommendation",{incidentId:id},r=>assert.equal(r.suggestedTeam,"Team A"));
  await step("draft_shared_review",{incidentId:id,expectedVersion:0,note:"Capacity review for fictional incident."},r=>assert.equal(r.ok,true));
  assert.equal(sharedView().proposal.id,id);
  assert.equal((await api(DB,"snapshot",{code:codes.command})).data.incidents[0].state,"new");
  await step("read_website_context",{},r=>assert.equal(r.location.lat,25.59));
  await step("open_website_section",{section:"weather"},r=>assert.equal(page,"weather"));
  await step("read_local_environment",{},r=>assert.equal(r.weather.temperature,18));
  await step("read_local_alerts",{},r=>assert.equal(r.official.coverage,"fixture only"));
  await step("find_local_facilities",{kind:"hospital"},r=>assert.equal(r.places.length,1));
  await step("compare_citizen_routes",{destinationName:"Patna"},r=>{assert.equal(r.alternatives[0].km,1.2);assert.equal(shown.destination,"Patna, Bihar")});
  await step("read_workspace_draft",{},r=>assert.match(r.message,/Six people/));
  role="command";
  await step("read_workspace_incidents",{},r=>assert.equal(r.incidents[0].id,id));
  await step("recommend_workspace_team",{incidentId:id},r=>assert.equal(r.suggestedTeam,"Team A"));
  await step("stage_workspace_review",{incidentId:id,expectedVersion:0,note:"Review fictional capacity."},r=>{assert.equal(r.ok,true);assert.equal(staged.id,id)});
  await step("read_workspace_map_filters",{},r=>assert.ok(r.cities.includes("patna")));
  await step("filter_workspace_map",{city:"patna",state:"new",hazard:"flood",priority:true},r=>{assert.equal(r.matched,1);assert.equal(filter.city,"patna")});
  await step("focus_workspace_incident",{incidentId:id},r=>{assert.equal(r.ok,true);assert.equal(focus,id)});
  assert.deepEqual(seen,new Set(defs.keys()));assert.equal(seen.size,25);
  assert.equal((await api(DB,"snapshot",{code:codes.command})).data.incidents[0].state,"new");
  for(const d of defs.values())assert.throws(()=>validateData(d.inputSchema,{unexpected:42}));
 }finally{disconnectShared();setAgentConsent(false);globalThis.fetch=orig;for(const k of ["location","TG82Consent","TG72","TGOps59","TG82Stage","TG92ShowRoutes"])delete globalThis[k];DB.close()}
});
test("route provider failure preserves a truthful clickable handoff and revocation suppresses stale results",async()=>{
 const orig=globalThis.fetch;let consent=true,shown=null;
 globalThis.location={origin:base};globalThis.TG82Consent=()=>consent;globalThis.TG72={agentContext:()=>({role:"citizen",location:{lat:25.59,lon:85.14,name:"Patna"}})};globalThis.TG92ShowRoutes=r=>shown=r;
 try{globalThis.fetch=async()=>new Response("unavailable",{status:503});const r=await call("compare_citizen_routes",{destinationLat:25.77,destinationLon:84.73,destinationName:"Chapra"});assert.equal(r.ok,false);assert.equal(r.mode,"handoff_only");assert.equal(r.alternatives.length,0);assert.equal(new URL(r.handoff).hostname,"www.google.com");assert.equal(shown,r);
  shown=null;globalThis.fetch=async()=>{consent=false;return Response.json({routes:[{distance:100,duration:10}]})};const denied=await call("compare_citizen_routes",{destinationLat:25.77,destinationLon:84.73});assert.equal(denied.ok,false);assert.equal(denied.handoff,undefined);assert.equal(shown,null);
  consent=true;globalThis.fetch=async()=>{consent=false;return Response.json({weather:{temperature_2m:18}})};assert.equal((await call("read_local_environment")).ok,false);
 }finally{globalThis.fetch=orig;for(const k of ["location","TG82Consent","TG72","TG92ShowRoutes"])delete globalThis[k]}
});
test("approval rejects incompatible or over-capacity teams, preserves review and releases declined assignment",async()=>{
 const db=localDb();try{const c=(await api(db,"create",{})).data.codes;
 const large=(await report(db,c,18)).data.id,small=(await report(db,c,6)).data.id;
 const tr=(id,action,team,version=0,role="command")=>api(db,"transition",{code:c[role],id,action,team,version});
 assert.equal((await tr(large,"assign","Team A")).status,409);
 assert.equal((await tr(small,"assign","Team B")).status,409);
 assert.equal((await tr(large,"review","Team A",0,"rescue")).status,200);
 assert.equal((await tr(large,"approve",null,1)).status,409);
 assert.equal((await tr(small,"assign","Team A")).status,409);
 assert.equal((await tr(large,"return_review",null,1)).data.state,"new");
 assert.equal((await tr(small,"assign","Team A")).status,200);
 // A staged review has no approved mission. Separate fresh room tests release.
 const c2=(await api(db,"create",{})).data.codes,one=(await report(db,c2)).data.id,two=(await report(db,c2)).data.id;
 const next=(id,action,team,version,role)=>api(db,"transition",{code:c2[role],id,action,team,version});
 assert.equal((await next(one,"assign","Team A",0,"command")).status,200);
 assert.equal((await next(two,"assign","Team A",0,"command")).status,409);
 assert.equal((await next(one,"decline",null,1,"rescue")).status,200);
 assert.equal((await next(two,"assign","Team A",0,"command")).status,200);
 const s=(await api(db,"snapshot",{code:c2.citizen})).data;assert.equal(s.incidents.find(x=>x.id===one).state,"new");assert.equal(s.incidents.find(x=>x.id===two).state,"approved");
 }finally{db.close()}
});
test("real runtime controls advertise documented checker markers and accessible launch relationships",()=>{
 const adapter=fs.readFileSync(new URL("../v3/public/agent-experience91.js",import.meta.url),"utf8"),panel=fs.readFileSync(new URL("../v3/public/agent-panel82.js",import.meta.url),"utf8"),html=fs.readFileSync(new URL("../v3/public/assets/nexus.js",import.meta.url),"utf8");
 assert.match(adapter,/\["ns-key","key"\]/);assert.match(adapter,/\["ns-apply","key-save"\]/);assert.match(adapter,/\["ns-input","input"\]/);assert.match(adapter,/\["ns-send","send"\]/);assert.match(adapter,/setAttribute\("data-agent-check",mark\)/);assert.match(panel,/setAttribute\("aria-controls",d.id\)/);assert.match(html,/setAttribute\("aria-controls","tg82AgentPanel"\)/);
});
