import assert from "node:assert/strict";
import {test} from "node:test";
import "../v3/public/assets/acei.js";

const engine=globalThis.ACEI;
const defaultRun=engine.run({scenarioId:"mumbai"});

test("determinism, data shape, explicit synthetic limitations",()=>{
  assert.deepEqual(defaultRun,engine.run({scenarioId:"mumbai"}));
  assert.equal(defaultRun.nodes.length,25);
  assert.equal(defaultRun.edges.length,40);
  assert.equal(defaultRun.timeline.length,25);
  assert.equal(defaultRun.timeline.at(-1).minute,120);
  assert.match(defaultRun.limitations,/invented scenario assumptions/);
  assert.deepEqual(Object.keys(defaultRun.results),["shortest","static","acei"]);
  assert.ok(defaultRun.evidence.every(e=>["simulated","computed"].includes(e.type)));
});

function checkCapacity(run){
  for(const result of Object.values(run.results)){
    const demand=run.nodes.reduce((n,v)=>n+v.population,0);
    assert.equal(result.totalPeople,demand);
    assert.equal(result.evacuated+result.unassigned,demand);
    assert.equal(result.unplanned+result.blocked+result.evacuated,demand);
    assert.equal(result.assignments.reduce((s,a)=>s+a.people,0),demand);
    assert.equal(result.shelterLoads.reduce((s,a)=>s+a.people,0),result.evacuated);
    assert.ok(result.shelterLoads.every(x=>x.people<=x.capacity&&x.reserved<=x.capacity));
    assert.equal(result.shelterOverload,0);
    const slots={};
    for(const a of result.assignments){
      let to=a.origin,prior=a.start;
      for(const seg of a.segments){
        assert.equal(seg.from,to);assert.ok(seg.start>=prior&&seg.end>seg.start);
        const edge=run.edges.find(e=>e.id===seg.edgeId);assert.ok(edge);
        assert.ok(edge.from===seg.from&&edge.to===seg.to||edge.to===seg.from&&edge.from===seg.to);
        assert.equal(seg.end-seg.start,edge.minutes);
        assert.equal(seg.slot,edge.id+"@"+Math.floor(seg.start/5));
        assert.ok(!(run.params.bridgeClosed&&edge.bridge));
        slots[seg.slot]=(slots[seg.slot]||0)+a.people;
        if(result.method==="acei"){assert.ok(seg.depth+.035<.300000001);assert.equal(seg.closedAt,null)}
        to=seg.to;prior=seg.end;
      }
      if(a.shelter){assert.equal(to,a.shelter);assert.ok(a.arrival>=prior)}
    }
    for(const [slot,num] of Object.entries(slots))assert.ok(num<=run.edges.find(e=>e.id===slot.split("@")[0]).capacity);
  }
}
test("all methods obey the same departure-slot and shelter constraints",()=>{
  checkCapacity(defaultRun);
  checkCapacity(engine.run({scenarioId:"patna",rainfall:1.25,delay:10,bridgeClosed:true,outage:.4}));
  checkCapacity(engine.run({scenarioId:"guwahati",rainfall:.8,delay:5,shelterScale:.65,outage:.5}));
});

test("counterfactuals change computed depths, accessibility, capacity, signal outcomes",()=>{
  const extreme=engine.run({rainfall:2.5,delay:35,bridgeClosed:true,shelterScale:.5,outage:.95});
  assert.ok(extreme.timeline.at(-1).closedEdges.length>=defaultRun.timeline.at(-1).closedEdges.length);
  assert.notDeepEqual(extreme.timeline.map(t=>t.depths),defaultRun.timeline.map(t=>t.depths));
  assert.ok(extreme.nodes.filter(n=>n.type==="shelter").reduce((s,n)=>s+n.capacity,0)<defaultRun.nodes.filter(n=>n.type==="shelter").reduce((s,n)=>s+n.capacity,0));
  assert.ok(extreme.results.acei.evacuated<defaultRun.results.acei.evacuated);
  assert.ok(extreme.signal.delivered<defaultRun.signal.delivered);
  assert.ok(extreme.results.acei.unassigned>0);
  checkCapacity(extreme);
});

test("benchmark compares exposure AND completion; contains adverse/no-win case",()=>{
  const rows=engine.benchmark();
  assert.equal(rows.length,5);
  assert.deepEqual(rows,engine.benchmark());
  const urban=rows.find(r=>r.id==="urban"),bridge=rows.find(r=>r.id==="bridge"),severe=rows.find(r=>r.id==="severe");
  assert.equal(urban.results.acei.evacuated,urban.results.shortest.evacuated);
  assert.ok(urban.results.acei.exposurePersonMinutes<urban.results.shortest.exposurePersonMinutes);
  assert.ok(bridge.results.acei.evacuated<bridge.results.shortest.evacuated);
  assert.equal(severe.results.acei.evacuated,0);
  assert.equal(severe.results.acei.meanTravelMinutes,null);
});

test("timeline counts reflect computed assignments, not decorative counters",()=>{
  assert.equal(defaultRun.timeline.at(-1).evacuated,defaultRun.results.acei.evacuated);
  assert.equal(defaultRun.timeline.at(-1).deliveries,defaultRun.signal.delivered);
  for(let i=1;i<defaultRun.timeline.length;i++){
    const a=defaultRun.timeline[i-1],b=defaultRun.timeline[i];
    assert.ok(b.evacuated>=a.evacuated);assert.ok(b.deliveries>=a.deliveries);
    assert.ok(Object.values(b.depths).every(d=>d>=0));
    assert.ok(b.vehicles.every(v=>v.progress>=0&&v.progress<1));
  }
});

test("SignalZero: deduplicated delivery, ACK follows delivery, expiry respected",()=>{
  const r=defaultRun.signal;
  assert.equal(r.records.length,r.messages);
  assert.equal(r.delivered+r.expired,r.messages);
  assert.ok(r.acknowledged<=r.delivered);
  for(const m of r.records){
    const events=r.events.filter(e=>e.messageId===m.id);
    assert.ok(events.filter(e=>e.type==="delivered").length<=1);
    assert.ok(events.filter(e=>e.type==="acknowledged").length<=1);
    if(m.deliveredAt!==null)assert.ok(m.deliveredAt>=m.created&&m.deliveredAt<m.created+m.ttl);
    if(m.acknowledgedAt!==null)assert.ok(m.acknowledgedAt>m.deliveredAt);
    if(m.status==="expired")assert.equal(m.deliveredAt,null);
  }
});

test("rescue assignments use available teams and actual time-dependent paths",()=>{
  const r=engine.run({scenarioId:"patna",rainfall:1.25,delay:10,bridgeClosed:true});
  for(const mission of r.rescue.missions){
    assert.ok(mission.priority>=0&&mission.priority<=100);
    if(mission.assignedTeam){
      assert.ok(r.rescue.teams.some(t=>t.id===mission.assignedTeam));
      assert.ok(mission.etaMinutes>=0);
      for(const s of mission.segments)assert.ok(s.depth+.035<.300000001);
    }
  }
});
