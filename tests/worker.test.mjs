import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker from '../dist/server/index.js';
const J=x=>new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}});
const request=(p,body,env={})=>worker.fetch(new Request('https://example.test'+p,{...(body!==undefined?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})}),env,{});
const loc={lat:25.68,lon:85.12};
const fakeContext=url=>{
 if(url.includes('elevation'))return J({elevation:[100,110,90,100,100,100,100]});
 if(url.includes('flood-api'))return J({daily:{time:Array(10).fill('2026-12-27'),river_discharge:Array.from({length:10},(_,i)=>100+i)}});
 if(url.includes('open-meteo'))return J({daily:{time:Array(10).fill('2026-12-27'),precipitation_sum:Array.from({length:10},(_,i)=>i),temperature_2m_max:Array(10).fill(26),wind_speed_10m_max:Array(10).fill(15)},hourly:{soil_moisture_0_to_1cm:Array(240).fill(.25)}});
 throw Error('Unexpected request '+url)
};
test('assets, exact binary video range, headers and no secret exposure',async()=>{
 const home=await request('/');assert.equal(home.status,200);assert.match(await home.text(),/signalzero.js/);
 const atlas=await request('/atlas.html');assert.equal(atlas.status,302);assert.equal(atlas.headers.get('location'),'/?workspace=command');
 const video=await worker.fetch(new Request('https://example.test/assets/media/earth-india.mp4',{headers:{range:'bytes=0-99'}}));assert.equal(video.status,206);assert.equal((await video.arrayBuffer()).byteLength,100);assert.match(video.headers.get('content-range'),/^bytes 0-99\//);assert.equal(video.headers.get('content-type'),'video/mp4');
 const img=await request('/assets/media/workspaces.webp');assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/webp');
 const status=await (await request('/api/status',undefined,{NEBIUS_API_KEY:'TEST-SECRET-DO-NOT-RETURN'})).text();assert.doesNotMatch(status,/TEST-SECRET/);
});
test('invalid geography and malformed JSON fail explicitly',async()=>{
 assert.equal((await request('/api/protect',{lat:'no',lon:85})).status,400);
 assert.equal((await worker.fetch(new Request('https://example.test/api/protect',{method:'POST',body:'{'}))).status,400);
});
test('real evidence adapter with controlled fixture, Hindi and no-key fallback',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async u=>fakeContext(String(u));
 try{const r=await request('/api/protect',{...loc,language:'hi',hazard:'River flood'});assert.equal(r.status,200);const a=await r.json();assert.equal(a.state,'UNVERIFIED');assert.equal(a.reportedHazard,'River flood');assert.equal(a.available,3);assert.equal(a.evidence.weather.pastTotal,21);assert.equal(a.evidence.weather.futureTotal,24);assert.equal(a.evidence.weather.maxTemperature,26);assert.equal(a.evidence.river.forecastPeak,109);assert.match(a.summary,/112/);assert.match(a.summary,/जानकारी/);const b=await(await request('/api/agent',{...loc,question:'test'})).json();assert.equal(b.mode,'evidence');assert.equal(b.model,null)}finally{globalThis.fetch=original}
});
test('provider failures do not become zero risk',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>new Response('unavailable',{status:503});try{const a=await(await request('/api/protect',{lat:24.9,lon:85.4})).json();assert.equal(a.available,0);assert.equal(a.evidence.weather,null);assert.equal(a.state,'UNVERIFIED');assert.match(a.summary,/not verified/)}finally{globalThis.fetch=original}
});
test('Nebius tool protocol, bounded rounds, actual tool execution under fixture',async()=>{
 const original=globalThis.fetch;let rounds=0;
 globalThis.fetch=async(u,o)=>{const url=String(u);if(url.includes('tokenfactory')){assert.match(o.headers.authorization,/Bearer TEST-KEY/);if(url.endsWith('/models'))return J({data:[{id:'fixture/tool-model'}]});const b=JSON.parse(o.body);rounds++;if(rounds===1){assert.equal(b.tool_choice.function.name,'get_location_evidence');return J({choices:[{message:{role:'assistant',tool_calls:[{id:'t1',type:'function',function:{name:'get_location_evidence',arguments:'{}'}},{id:'t2',type:'function',function:{name:'get_planning_scenario',arguments:'{}'}}]}}]})}assert.ok(b.messages.some(v=>v.role==='tool'&&v.tool_call_id==='t1'&&JSON.parse(v.content).weather.pastTotal===21));assert.ok(b.messages.some(v=>v.role==='tool'&&v.tool_call_id==='t2'&&JSON.parse(v.content).results.acei));return J({choices:[{message:{content:'Fixture answer based on evidence.'}}]})}return fakeContext(url)};
 try{const c=await(await request('/api/nebius/connect',{key:'TEST-KEY'})).json();assert.deepEqual(c.models,['fixture/tool-model']);const a=await(await request('/api/agent',{...loc,model:'fixture/tool-model',key:'TEST-KEY',question:'Compare'})).json();assert.equal(rounds,2);assert.equal(a.mode,'nebius');assert.match(a.answer,/Fixture answer based on evidence/);assert.match(a.answer,/not verified/);assert.ok(a.toolsUsed.includes('get_planning_scenario'));assert.ok(a.trace.some(x=>x.name==='Grounding validation'&&x.status==='evidence tool executed'));assert.doesNotMatch(JSON.stringify(a),/TEST-KEY/)}finally{globalThis.fetch=original}
});
test('unverified tool-less model answer withheld',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async(u)=>String(u).includes('tokenfactory')?J({choices:[{message:{content:'Unsafe fabricated answer'}}]}):fakeContext(String(u));try{const a=await(await request('/api/agent',{...loc,key:'TEST-KEY',model:'fixture',question:'Is it safe?'})).json();assert.doesNotMatch(a.answer,/fabricated/);assert.match(a.answer,/not verified/)}finally{globalThis.fetch=original}
});
test('no-location conversation is meaningful, distinct and explicitly non-generative',async()=>{
 const cases=[['Hello',/Hello/],['How do I leave?',/destination/],['Find hospital',/hospital/],['How does SignalZero work offline?',/SignalZero/],['नमस्ते',/नमस्ते/],['मुझे अस्पताल चाहिए',/अस्पताल/],['Tell me a joke',/generative AI service is not active/]];
 for(const [question,re] of cases){const r=await request('/api/agent',{question});assert.equal(r.status,200);const a=await r.json();assert.equal(a.mode,'evidence');assert.match(a.answer,re);assert.ok(a.actions.length);assert.equal(a.evidence,null)}
});
test('selected location response has measured evidence and fallback action',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async u=>fakeContext(String(u));try{const a=await(await request('/api/agent',{...loc,question:'How much rainfall in past week?'})).json();assert.match(a.answer,/21 mm/);assert.match(a.answer,/24 mm/);assert.ok(a.actions.some(x=>x.type==='protect'));assert.match(a.answer,/not verified/)}finally{globalThis.fetch=original}
});
test('model endpoint error or malformed response still returns grounded explicit fallback',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async u=>String(u).includes('tokenfactory')?new Response('failure',{status:401}):fakeContext(String(u));try{const a=await(await request('/api/agent',{question:'Find hospital',key:'TEST-KEY',model:'fixture'})).json();assert.equal(a.mode,'evidence');assert.equal(a.reason,'credentials_rejected');assert.match(a.answer,/hospitals/);assert.doesNotMatch(JSON.stringify(a),/TEST-KEY/)}finally{globalThis.fetch=original}
});
test('no-location live protocol preserves bounded conversation and uses evidence tool',async()=>{
 const original=globalThis.fetch;let rounds=0;globalThis.fetch=async(u,o)=>{assert.match(String(u),/tokenfactory/);const b=JSON.parse(o.body);rounds++;if(rounds===1){assert.ok(b.messages.some(x=>x.content==='Hello before'));return J({choices:[{message:{tool_calls:[{id:'loc',type:'function',function:{name:'get_location_evidence',arguments:'{}'}}]}}]})}assert.ok(b.messages.some(x=>x.role==='tool'&&JSON.parse(x.content).status==='no_location'));return J({choices:[{message:{content:'नमस्ते! मैं आपकी कैसे सहायता कर सकता हूँ?'}}]})};try{const a=await(await request('/api/agent',{question:'नमस्ते',language:'hi',history:[{role:'user',content:'Hello before'}],key:'TEST-KEY',model:'fixture'})).json();assert.equal(a.mode,'nebius');assert.match(a.answer,/नमस्ते/);assert.equal(rounds,2)}finally{globalThis.fetch=original}
});
test('hospital search excludes veterinary facilities and sorts by proximity; generic shelters rejected',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async u=>J(String(u).includes('overpass.private.coffee')?{elements:[{type:'node',id:1,lat:25.68,lon:85.12,tags:{amenity:'shelter',name:'Flyover, Patna'}},{type:'node',id:2,lat:25.69,lon:85.13,tags:{name:'Cyclone shelter, Patna'}}]}:[{lat:25.6,lon:85.15,type:'hospital',display_name:'Distant Hospital'},{lat:25.681,lon:85.121,type:'veterinary',display_name:'Government veternary hospital'},{lat:25.681,lon:85.121,type:'hospital',display_name:'Near Hospital'}]);
 try{const h=await(await request('/api/places?lat=25.68&lon=85.12&kind=hospital')).json();assert.deepEqual(h.places.map(x=>x.name),['Near Hospital','Distant Hospital']);const s=await(await request('/api/places?lat=25.68&lon=85.12&kind=shelter')).json();assert.deepEqual(s.places.map(x=>x.name),['Cyclone shelter, Patna']);assert.match(s.warning,/not verified/)}finally{globalThis.fetch=original}
});
test('cross-origin agent POST and oversized requests rejected without processing',async()=>{
 const r=await worker.fetch(new Request('https://example.test/api/agent',{method:'POST',headers:{origin:'https://other.example'},body:JSON.stringify({question:'Hello'})}));assert.equal(r.status,403);
 const big=await request('/api/agent',{question:'x'.repeat(33000)});assert.equal(big.status,413)
});
test('correct soil variable and daily-only retry for an HTTP 400',async()=>{
 const original=globalThis.fetch;let requests=0;
 globalThis.fetch=async u=>{const url=String(u);if(url.includes('/forecast?')){requests++;if(url.includes('hourly=')){assert.match(url,/soil_moisture_0_to_1cm/);return new Response('field not supported',{status:400})}return fakeContext(url)}return fakeContext(url)};
 try{const a=await(await request('/api/protect',{lat:19.08,lon:72.88})).json();assert.equal(requests,2);assert.equal(a.available,3);assert.equal(a.evidence.weather.pastTotal,21);assert.match(a.trace[0].note,/daily-only/)}finally{globalThis.fetch=original}
});
test('null arrays do not become valid data; alternate forecast has explicit time span and no false history',async()=>{
 const original=globalThis.fetch;let requests=0;const start=Date.UTC(2026,11,27,0);globalThis.fetch=async u=>{const url=String(u);if(url.includes('/forecast?')){requests++;return new Response('rate limited',{status:429})}if(url.includes('api.met.no'))return J({properties:{timeseries:Array.from({length:12},(_,i)=>({time:new Date(start+i*21600000).toISOString(),data:{instant:{details:{air_temperature:24,wind_speed:3}},next_6_hours:{details:{precipitation_amount:2}}}}))}});if(url.includes('elevation'))return J({elevation:[null,null,null,null,null]});return J({daily:{river_discharge:Array(10).fill(null)}})};
 try{const a=await(await request('/api/protect',{lat:26.1,lon:91.7})).json();assert.equal(requests,2);assert.equal(a.available,1);assert.equal(a.evidence.weather.provider,'MET Norway');assert.equal(a.evidence.weather.pastTotal,null);assert.equal(a.evidence.weather.futureTotal,24);assert.equal(a.evidence.weather.futureLabel,'Next 72 forecast hours');assert.equal(a.evidence.river,null);assert.equal(a.evidence.terrain,null);assert.equal(a.trace[0].status,'partial');assert.equal(a.trace[1].status,'unavailable')}finally{globalThis.fetch=original}
});
test('incomplete forecast intervals never pass as a 72 hour rainfall total',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async u=>String(u).includes('api.met.no')?J({properties:{timeseries:[{time:'2026-12-27T00:00:00Z',data:{instant:{details:{air_temperature:20}},next_6_hours:{details:{precipitation_amount:20}}}}]}}):new Response('outage',{status:503});
 try{const a=await(await request('/api/protect',{lat:28.61,lon:77.21})).json();assert.equal(a.evidence.weather.futureTotal,null);assert.equal(a.evidence.weather.maxTemperature,20);assert.equal(a.trace[0].status,'partial');assert.equal(a.state,'UNVERIFIED')}finally{globalThis.fetch=original}
});
test('voice assets served with correct MIME and version',async()=>{
 const status=await(await request('/api/status')).json();assert.equal(status.version,'9.3.2');
 const sample=await request('/assets/voice-test51.wav');assert.equal(sample.status,200);assert.equal(sample.headers.get('content-type'),'audio/wav');assert.equal(new TextDecoder().decode((await sample.arrayBuffer()).slice(0,4)),'RIFF');
 const script=await request('/assets/voice-worker51.js');assert.equal(script.status,200);assert.match(await script.text(),/automatic-speech-recognition/);
});
test('historical model archive fallback uses exact seven complete local dates, not fabricated zeros',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async u=>{const url=String(u);if(url.includes('historical-forecast-api')){const p=new URL(url).searchParams,start=Date.parse(p.get('start_date')+'T00:00:00Z'),days=Array.from({length:7},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10));assert.equal(p.get('end_date'),days[6]);assert.equal(p.get('timezone'),'Asia/Kolkata');return J({daily:{time:days,precipitation_sum:[1,2,3,4,0,0,0]}})}if(url.includes('/forecast?'))return J({daily:{precipitation_sum:[null,null,null,null,null,null,null,1,2,3]}});return new Response('unavailable',{status:503})};
 try{const a=await(await request('/api/protect',{lat:23.9,lon:78.9})).json();assert.equal(a.evidence.weather.pastTotal,10);assert.equal(a.evidence.weather.futureTotal,6);assert.match(a.evidence.weather.historyProvider,/historical forecast archive/);assert.equal(a.evidence.weather.historyDates.length,7)}finally{globalThis.fetch=original}
});
