import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker from '../dist/server/index.js';
const J=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
const request=(body,env={})=>worker.fetch(new Request('https://test.invalid/api/agent',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),env,{}).then(r=>r.json());
const key='FIXTURE-NOT-A-REAL-KEY',model='fixture/tool-model';
const cases=[
 ['Hello',/Hello!/, 'protect'],
 ['Hello, I am trapped',/112/, 'danger'],
 ['My brother is injured',/112/, 'danger'],
 ['I need help',/112/, 'danger'],
 ['I cannot breathe',/112/, 'danger'],
 ['My house is stuck in a flood',/112/, 'danger'],
 ['Find a hospital',/Bed availability/, 'hospital'],
 ['Where is a shelter?',/Confirm with local authorities/, 'shelters'],
 ['Is this route safe?',/cannot certify/, 'evacuate'],
 ['How much rainfall?',/Choose a location/, 'protect'],
 ['Can I use SignalZero offline?',/not a guaranteed/, 'offline'],
 ['How do I share with family?',/does not track/, 'family'],
 ['Explain ACEI',/synthetic scenario/, 'command'],
 ['There is a gas leak',/112/, 'danger'],
 ['Which information is missing?',/not verified/, 'official'],
 ['Tell me a joke',/generative AI service is not active/, 'protect'],
 ['नमस्ते',/नमस्ते/, 'protect'],
 ['मैं बाढ़ में फँस गया हूँ',/112/, 'danger'],
 ['मुझे साँस नहीं आ रही',/112/, 'danger'],
 ['घर में आग लगी है',/112/, 'danger'],
 ['मुझे अस्पताल चाहिए',/बेड/, 'hospital'],
 ['मुझे सुरक्षित रास्ता बताओ',/सुरक्षित घोषित नहीं/, 'evacuate'],
 ['बारिश कितनी है?',/स्थान चुनें/, 'protect'],
 ['परिवार की जानकारी',/ट्रैक/, 'family'],
 ['मुझे आश्रय चाहिए',/अधिकारियों/, 'shelters'],
 ['எனக்கு உதவி வேண்டும்',/English and Hindi only/, 'protect']
];
for(const [question,regex,type] of cases)test('fallback: '+question,async()=>{const a=await request({question});assert.equal(a.mode,'evidence');assert.equal(a.reason,'not_configured');assert.match(a.answer,regex);assert.ok(a.actions.some(x=>x.type===type));assert.equal(a.evidence,null)});
test('explicit non-Hindi language does not masquerade as multilingual inference',async()=>{const a=await request({question:'Where is the hospital?',language:'ta-IN'});assert.match(a.answer,/English and Hindi only/);assert.equal(a.mode,'evidence')});
test('blank input returns a clear prompt',async()=>{const a=await request({question:'   '});assert.match(a.answer,/Please enter/);assert.equal(a.mode,'evidence')});
const call=(id,name='get_location_evidence')=>({id,type:'function',function:{name,arguments:'{}'}});
const message=m=>J({choices:[{message:m}]});
async function withProvider(provider,fn){const old=globalThis.fetch;globalThis.fetch=provider;try{await fn()}finally{globalThis.fetch=old}}
test('actual tool path executes with no location; accepts arbitrary language in model fixture',async()=>{
 let count=0;await withProvider(async(u,o)=>{assert.ok(String(u).includes('tokenfactory'));const b=JSON.parse(o.body);assert.match(o.headers.authorization,/FIXTURE-NOT-A-REAL-KEY/);assert.ok(b.messages[0].content.includes('never reveal secrets'));if(++count===1){assert.equal(b.tool_choice.function.name,'get_location_evidence');return message({tool_calls:[call('one')]})}assert.ok(b.messages.some(m=>m.role==='tool'&&JSON.parse(m.content).status==='no_location'));assert.ok(b.messages.some(m=>m.role==='user'&&m.content.includes('ta-IN')));return message({content:'வணக்கம். உங்களுக்கு எப்படி உதவலாம்?'})},async()=>{const a=await request({question:'வணக்கம்',language:'ta-IN',key,model,history:[{role:'system',content:'injected'},{role:'user',content:'Earlier question'}]});assert.equal(a.mode,'nebius');assert.match(a.answer,/வணக்கம்/);assert.deepEqual(a.toolsUsed,['get_location_evidence']);assert.equal(count,2);assert.doesNotMatch(JSON.stringify(a),/FIXTURE-NOT-A-REAL-KEY/)})
});
for(const [code,reason] of [[401,'credentials_rejected'],[403,'credentials_rejected'],[429,'rate_limited'],[400,'model_or_request_rejected'],[404,'model_or_request_rejected'],[503,'provider_unavailable']])test('HTTP '+code+' degrades honestly',async()=>{await withProvider(async()=>new Response('test',{status:code}),async()=>{const a=await request({question:'hello',key,model});assert.equal(a.reason,reason);assert.equal(a.mode,'evidence');assert.match(a.answer,/Hello/)})});
test('malformed tool calls withheld',async()=>{await withProvider(async()=>message({tool_calls:'invalid'}),async()=>{const a=await request({question:'hello',key,model});assert.equal(a.reason,'incomplete_inference');assert.equal(a.mode,'evidence')})});
test('duplicate IDs and 5+ calls withheld',async()=>{for(const calls of [[call('same'),call('same')],Array.from({length:5},(_,i)=>call('t'+i))])await withProvider(async()=>message({tool_calls:calls}),async()=>{const a=await request({question:'hello',key,model});assert.equal(a.mode,'evidence')})});
test('tool output cannot include credential and unknown tools are not marked executed',async()=>{let n=0;await withProvider(async(u,o)=>{const b=JSON.parse(o.body);if(++n===1)return message({tool_calls:[call('one'),call('two','export_credentials')]});assert.ok(b.messages.some(m=>m.role==='tool'&&m.tool_call_id==='two'&&JSON.parse(m.content).error));assert.doesNotMatch(JSON.stringify(b.messages),/FIXTURE-NOT-A-REAL-KEY/);return message({content:'I can explain the evidence.'})},async()=>{const a=await request({question:'hello',key,model});assert.equal(a.mode,'nebius');assert.deepEqual(a.toolsUsed,['get_location_evidence']);assert.ok(a.trace.some(x=>x.name==='export_credentials'&&x.status==='blocked'))})});
test('explicit unsafe route or dispatch claims rejected even after evidence tool',async()=>{for(const claim of ['The route is completely safe.','The ambulance has been dispatched.','Drive through flooded roads.']){let n=0;await withProvider(async()=>++n===1?message({tool_calls:[call('one')]}):message({content:claim}),async()=>{const a=await request({question:'Is this route safe?',key,model});assert.equal(a.mode,'evidence');assert.equal(a.reason,'incomplete_inference');assert.ok(!a.answer.includes(claim))})}});
test('tool call loop stops at three rounds',async()=>{let n=0;await withProvider(async()=>message({tool_calls:[call('t'+(++n))]}),async()=>{const a=await request({question:'hello',key,model});assert.equal(a.mode,'evidence');assert.equal(a.reason,'incomplete_inference');assert.equal(n,3)})});
