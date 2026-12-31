import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../v3/public/assets/acei.js';
const s=fs.readFileSync(new URL('../v3/public/assets/modes.js',import.meta.url),'utf8');
test('geographic map shows illustrative extent only, no synthetic lines or dots',()=>{
 const block=s.slice(s.indexOf('function makeMap(){'),s.indexOf('function refreshLayer(){'));
 assert.match(block,/L\.rectangle/);assert.match(block,/Illustrative extent/);assert.doesNotMatch(block,/circleMarker|L\.polyline|f\.vehicles/);
});
test('semantic mission cards and selected computed rescue segments appear only on the plan',()=>{
 const block=s.slice(s.indexOf('function drawModel(){'),s.indexOf('function drawSignal(){'));
 assert.match(block,/data-model-mission/);assert.match(block,/m\?\.segments/);assert.match(block,/m\?\.nodeId/);assert.match(block,/residents/);assert.match(block,/capacity/);
 const data=globalThis.ACEI.run({scenarioId:'mumbai'});assert.ok(data.rescue.missions.some(m=>m.segments?.length));assert.ok(data.nodes.some(n=>n.type==='shelter'&&n.capacity>0));
});
test('message tracker uses actual simulated record timestamps, not fake graph dots',()=>{
 const block=s.slice(s.indexOf('function drawSignal(){'),s.indexOf('function onClick(e){'));
 assert.match(block,/r\.deliveredAt<=minute/);assert.match(block,/r\.acknowledgedAt<=minute/);assert.match(block,/r\.created\+r\.ttl/);assert.doesNotMatch(block,/<circle|<svg/);
 const data=globalThis.ACEI.run({scenarioId:'mumbai'});assert.equal(data.signal.records.length,data.signal.messages);
});
