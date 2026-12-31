const assert=require('node:assert/strict');
global.window=global;require('../dist/assets/geodata.js');require('../dist/assets/engine.js');
let cases=0;
for(let [key,city] of Object.entries(TG_GEO.cities)){
  let g=TG.graph(city);assert(g.component.length>0);
  for(let rain of [0,25,50,90,100]){
    let f=TG.flood(rain),f2=TG.flood(rain);assert.equal(f.frames.length,37);assert.deepEqual(f.frames[36],f2.frames[36]);assert(f.frames.every(frame=>frame.every(x=>Number.isFinite(x)&&x>=0)));
    for(let minute of [0,30,60,120,180])for(let outage of [0,35,95]){
      let n=TG.network(g,f,minute,outage),base=TG.allocate(g,f,minute,600,false),a=TG.allocate(g,f,minute,600,true,n);
      assert.equal(a.assigned+a.unassigned,600);assert.equal(base.assigned+base.unassigned,600);
      assert(a.remain.every(x=>x>=0));assert.equal(a.overload,0);assert(n.delivered<=n.total);
      assert(a.routes.every(r=>r.path.length>0&&r.people>0&&Number.isFinite(r.exposure)&&Number.isFinite(r.delay)));
      for(let r of a.routes)for(let i=1;i<r.path.length;i++)assert(g.adj[r.path[i-1]].some(e=>e.to===r.path[i]));
      for(let p of n.paths.filter(Boolean)){assert(n.device[p.at(-1)].gateway);for(let i=1;i<p.length;i++)assert(n.edges.some(e=>e.includes(p[i-1])&&e.includes(p[i])))}
      cases++;
    }
  }
  console.log(key+': '+g.component.length+' connected road nodes, '+city.buildings.length+' building ways');
}
console.log('PASS '+cases+' deterministic scenario invariants');
