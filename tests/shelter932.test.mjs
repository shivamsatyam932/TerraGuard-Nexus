import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
const req=(lat,lon)=>worker.fetch(new Request('https://example.test/api/places?kind=shelter&lat='+lat+'&lon='+lon),{},{}).then(r=>r.json());
const elm=(id,lat,lon,tags)=>({type:'node',id,lat,lon,tags});
test('India: radius expands; classification does not invent active sites or mislabel ordinary facilities',async()=>{
 const real=globalThis.fetch;let calls=0;
 globalThis.fetch=async(u,o)=>{calls++;assert.match(String(u),/overpass\.private\.coffee/);const q=new URLSearchParams(o.body).get('data');assert.match(q,/around:16000,25\.59,85\.14/);assert.doesNotMatch(q,/25\.5941/);assert.match(q,/out center 100/);return Response.json({elements:[elm(1,25.67,85.14,{name:'Fixture cyclone shelter'}),elm(2,25.60,85.14,{amenity:'community_centre',name:'Fixture community centre'}),elm(3,25.60,85.14,{amenity:'shelter',name:'Bus stop'}),elm(4,25.60,85.14,{name:'Emergency shelter',access:'private'}),elm(5,25.60,85.14,{name:'Emergency shelter',social_facility:'shelter'}),elm(6,25.9,85.14,{name:'Distant emergency shelter'})]})};
 try{const d=await req(25.5941,85.1376);assert.equal(d.radiusKm,15);assert.equal(d.providerStatus,'retrieved');assert.deepEqual(d.places.map(x=>x.classification),['mapped_shelter']);assert.deepEqual(d.potentialPlaces.map(x=>x.classification),['potential_refuge']);assert.deepEqual(d.confirmedActive,[]);assert.equal(d.activeCoverage,'unavailable');await req(25.5942,85.1377);assert.equal(calls,1)}finally{globalThis.fetch=real}
});
test('UK: nearby mapped candidate limits radius; no shelter activation inferred',async()=>{
 const real=globalThis.fetch;globalThis.fetch=async()=>Response.json({elements:[elm(11,51.51,-.13,{emergency:'disaster_help_point','disaster_help_point:shelter':'yes',name:'Fixture rest centre'}),elm(12,51.60,-.13,{amenity:'community_centre',name:'Far community centre'}),elm(13,51.51,-.13,{emergency:'assembly_point',name:'Workplace assembly point'})]});
 try{const d=await req(51.5074,-.1278);assert.equal(d.radiusKm,5);assert.equal(d.places.length,1);assert.equal(d.potentialPlaces.length,0);assert.equal(d.confirmedActive.length,0);assert.ok(d.authorities.some(x=>x.url==='https://www.gov.uk/find-local-council'))}finally{globalThis.fetch=real}
});
test('provider outage is not empty successful coverage and preserves authority links',async()=>{
 const real=globalThis.fetch;globalThis.fetch=async()=>new Response('busy',{status:503});
 try{const d=await req(22.57,88.36);assert.equal(d.providerStatus,'unavailable');assert.equal(d.providerError,'HTTP 503');assert.deepEqual(d.places,[]);assert.equal(d.radiusKm,null);assert.ok(d.authorities.length===2)}finally{globalThis.fetch=real}
});
test('citizen manual search and safety classification are present in published asset',async()=>{
 const r=await worker.fetch(new Request('https://example.test/assets/nexus.js'));
 const s=await r.text();assert.match(s,/shelterManualGo/);assert.match(s,/Potential refuge locations · NOT confirmed shelters/);assert.match(s,/maps\/search\/\?api=1/);assert.match(s,/Live official shelter activation is unavailable/);
});
