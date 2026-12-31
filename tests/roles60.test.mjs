import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const json=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
const send=async body=>(await worker.fetch(new Request('https://test.example/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}))).json();
const scenario={scenarioId:'patna',rainfall:1.2,delay:5};
const weather=()=>json({current:{time:'2026-12-29T18:00',temperature_2m:23.5,apparent_temperature:22,relative_humidity_2m:47}});
const aq=()=>json({current:{time:'2026-12-29T18:00',us_aqi:123,pm2_5:44}});
const provider=(name,id)=>({choices:[{message:{tool_calls:[{id,type:'function',function:{name,arguments:'{}'}}]}}],usage:{prompt_tokens:40,completion_tokens:5}});
const context=(u)=>u.includes('air-quality')?aq():u.includes('current=')?weather():new Response('fixture offline',{status:503});
const cases=[
 {scope:'citizen',question:'Current temperature and AQI?',lat:25.03,lon:85.12,required:'get_environment_conditions',verify:x=>{assert.equal(x.weather.temperature_2m,23.5);assert.equal(x.air.us_aqi,123)},response:'Open-Meteo estimates 23.5°C and CAMS US AQI 123.'},
 {scope:'rescue',question:'Which model mission has priority?',required:'get_planning_scenario',verify:x=>{assert.equal(x.params.scenarioId,'patna');assert.ok(x.rescue.missions.length);assert.ok(x.rescue.teams.length);assert.match(x.notice,/Synthetic/)},response:'The synthetic mission queue has modeled priorities and team assignments; no dispatch.'},
 {scope:'command',question:'Compare evacuation strategies',required:'get_planning_scenario',verify:x=>{assert.ok(x.results.acei);assert.ok(x.results.shortest);assert.equal(x.params.delay,5)},response:'Compare modeled ACEI completion and shortest path; not an official order.'},
 {scope:'command',question:'Show benchmark stress test',required:'get_research_comparison',verify:x=>{assert.ok(x.results.independent);assert.ok(x.rescue.nearest);assert.ok(x.cascade.length);assert.match(x.assumptions,/Synthetic/)},response:'Synthetic sensitivity results include independent and nearest baselines.'}
];
for(const c of cases)test('role-specific Nebius tool fixture: '+c.scope+' / '+c.required,async()=>{
 const old=globalThis.fetch;let rounds=0;globalThis.fetch=async(u,o)=>{
 if(!String(u).includes('tokenfactory'))return context(String(u));const b=JSON.parse(o.body);rounds++;
 assert.match(b.messages[0].content,new RegExp('in the '+c.scope+' workspace'));
 if(rounds===1){assert.equal(b.tool_choice.function.name,'get_location_evidence');return json(provider('get_location_evidence','loc'))}
 if(rounds===2){assert.equal(b.tool_choice.function.name,c.required);return json(provider(c.required,'role'))}
 assert.equal(b.tool_choice,'none');const out=b.messages.find(x=>x.role==='tool'&&x.tool_call_id==='role');c.verify(JSON.parse(out.content));return json({choices:[{message:{content:c.response}}],usage:{prompt_tokens:50,completion_tokens:10}});
 };
 try{const {verify,response,required,...body}=c;const a=await send({...body,scenario,key:'TEST-FIXTURE-KEY',model:'fixture'});assert.equal(a.mode,'nebius',JSON.stringify(a).slice(0,400));assert.equal(a.scope,c.scope);assert.ok(a.toolsUsed.includes(c.required));assert.ok(a.answer.includes(c.response));assert.equal(rounds,3);assert.equal(a.telemetry.providerRequests,3);assert.equal(a.telemetry.promptTokens,130);assert.equal(a.telemetry.completionTokens,20);assert.doesNotMatch(JSON.stringify(a),/TEST-FIXTURE-KEY/)}finally{globalThis.fetch=old}
});
test('unsupported operational answer with missing required tool is withheld',async()=>{const old=globalThis.fetch;let rounds=0;globalThis.fetch=async()=>json(++rounds===1?provider('get_location_evidence','loc'):{choices:[{message:{content:'Fabricated team assignment'}}]});try{const a=await send({scope:'rescue',question:'Which model mission has priority?',scenario,key:'fixture',model:'fixture'});assert.equal(a.mode,'evidence');assert.equal(a.reason,'incomplete_inference');assert.doesNotMatch(a.answer,/Fabricated/);assert.match(a.answer,/Model priority order/)}finally{globalThis.fetch=old}});
test('invalid tool arguments cannot satisfy required role tool',async()=>{const old=globalThis.fetch;let rounds=0;globalThis.fetch=async()=>{rounds++;if(rounds===1)return json(provider('get_location_evidence','loc'));if(rounds===2){const p=provider('get_planning_scenario','role');p.choices[0].message.tool_calls[0].function.arguments='{"dispatch":true}';return json(p)}return json({choices:[{message:{content:'All teams dispatched'}}]})};try{const a=await send({scope:'rescue',question:'Which model mission has priority?',scenario,key:'fixture',model:'fixture'});assert.equal(a.mode,'evidence');assert.equal(a.reason,'incomplete_inference');assert.ok(a.trace.some(x=>x.name==='get_planning_scenario'&&x.status==='blocked'))}finally{globalThis.fetch=old}});
test('disconnected assistant has independent useful fallbacks for all three workspaces',async()=>{const old=globalThis.fetch;globalThis.fetch=async u=>context(String(u));try{const c=await send({scope:'citizen',question:'Current temperature and AQI?',lat:25.04,lon:85.12});assert.equal(c.mode,'evidence');assert.match(c.answer,/23.5 °C/);assert.match(c.answer,/123/);const r=await send({scope:'rescue',question:'Which model mission has priority?',scenario});assert.match(r.answer,/Model priority order/);assert.match(r.answer,/synthetic/i);const a=await send({scope:'command',question:'Show benchmark stress test',scenario});assert.match(a.answer,/INDEPENDENT/);assert.match(a.answer,/Rescue assignments/);assert.equal(a.mode,'evidence')}finally{globalThis.fetch=old}});
