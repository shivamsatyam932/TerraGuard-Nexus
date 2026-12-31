/* TerraGuard Nexus ACEI: deterministic synthetic research demonstrator.
 * Not a hydraulic forecast, real map, certified evacuation plan or radio implementation.
 * Browser classic script and Node side-effect import share exactly the same engine.
 */
(function (root) {
  "use strict";
  const HORIZON = 120, STEP = 5, BATCH = 10, PASSAGE_LIMIT = .30, EXPOSURE_LEVEL = .08;
  const scenarios = Object.freeze([
    {id:"mumbai",name:"Mumbai • urban floodplain",description:"Hypothetical grid network near Mumbai; rising water and bridge disruption",center:[19.0760,72.8777],axis:"x",shift:0,stage:.97,pop:1,seed:13},
    {id:"patna",name:"Patna • river corridor",description:"Hypothetical river crossing, limited shelter capacity and delayed departure",center:[25.5941,85.1376],axis:"y",shift:4,stage:1.06,pop:1.08,seed:27},
    {id:"guwahati",name:"Guwahati • cascading disruption",description:"Hypothetical floodplain with more communication and access stress",center:[26.1445,91.7362],axis:"x",shift:-7,stage:1.12,pop:1.04,seed:41}
  ]);
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const num=(n,d,lo,hi)=>Number.isFinite(Number(n))?clamp(Number(n),lo,hi):d;
  const round=(n,d=2)=>Number(n.toFixed(d));
  const hash=(...values)=>{let h=2166136261;for(const v of values){for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}}return (h>>>0)/4294967296};
  const parameters=(options={})=>({
    seedOffset:Math.round(num(options.seedOffset,0,0,9999)),
    populationScale:num(options.populationScale,1,.5,2),
    roadScale:num(options.roadScale,1,.5,1.5),
    scenarioId:scenarios.some(s=>s.id===options.scenarioId)?options.scenarioId:"mumbai",
    rainfall:num(options.rainfall,1,.5,2.5),
    delay:Math.round(num(options.delay,0,0,45)),
    bridgeClosed:options.bridgeClosed===true,
    shelterScale:num(options.shelterScale,1,.35,1.5),
    outage:num(options.outage,.25,0,1),
    horizonMinutes:HORIZON,
    timeStepMinutes:STEP,
    groupSize:BATCH
  });
  function makeNetwork(s,p){
    const nodes=[],edges=[], shelters={n00:130,n04:140,n40:125,n44:135};
    const homes={n11:90,n12:80,n21:70,n22:70,n32:70,n33:80};
    const teamNodes=new Set(["n01","n43","n30"]);
    for(let r=0;r<5;r++)for(let c=0;c<5;c++){
      const id="n"+r+c,x=10+c*20,y=10+r*20;
      const type=shelters[id]?"shelter":homes[id]?"population":teamNodes.has(id)?"team":"junction";
      const name=type==="shelter"?"Shelter "+["NW","NE","SW","SE"][Object.keys(shelters).indexOf(id)]:type==="population"?"Zone "+(Object.keys(homes).indexOf(id)+1):type==="team"?"Team base "+(Array.from(teamNodes).indexOf(id)+1):"Junction "+r+"-"+c;
      const population=homes[id]?Math.round(homes[id]*s.pop*p.populationScale):0,capacity=shelters[id]?Math.floor(shelters[id]*p.shelterScale):0;
      // Synthetic relative elevation; shelters placed on higher model ground by design.
      const relativeElevation=round((type==="shelter"?.51:type==="team"?.22:.07)+.035*(hash(id,s.seed)-.5),3);
      nodes.push({id,label:name,x,y,lat:round(s.center[0]+(50-y)*.00055,5),lon:round(s.center[1]+(x-50)*.00061,5),type,capacity,population,vulnerability:population?round(.3+.65*hash("v",s.seed,id)):0,relativeElevation});
    }
    const add=(r,c,a,b)=>{
      const from="n"+r+c,to="n"+a+b;
      const isBridge=s.axis==="x"?r===2&&c===2&&b===3:c===2&&r===2&&a===3;
      const main=r===2||c===2;
      const minutes=main?4+Math.floor(hash(s.seed,from,to)*3):5+Math.floor(hash(s.seed,to,from)*4);
      const capacity=main?40+10*Math.floor(hash("cap",from,to,s.seed)*3):20+10*Math.floor(hash("cap",from,to,s.seed)*3);
      edges.push({id:from+"-"+to,from,to,minutes,capacity:Math.max(BATCH,Math.floor(capacity*p.roadScale/BATCH)*BATCH),bridge:isBridge});
    };
    for(let r=0;r<5;r++)for(let c=0;c<5;c++){if(c<4)add(r,c,r,c+1);if(r<4)add(r,c,r+1,c)}
    return {nodes,edges};
  }
  function makeHazard(s,p,net){
    const {nodes,edges}=net, nodeIndex=new Map(nodes.map((n,i)=>[n.id,i]));
    const nodeDepth=Array.from({length:HORIZON+1},(_,t)=>nodes.map(n=>{
      // Illustrative water-stage response: bounded monotone ramp, distance attenuation,
      // relative elevation; no hydraulic equations or calibration.
      const perpendicular=(s.axis==="x"?n.x:n.y)-(50+s.shift);
      const along=(s.axis==="x"?n.y:n.x)-50;
      const stage=s.stage*p.rainfall*(.045+.67*(1-Math.exp(-t/35)));
      return round(Math.max(0,stage-.0070*Math.abs(perpendicular)-.0023*Math.abs(along)-n.relativeElevation),3);
    }));
    const edgeIndex=new Map(edges.map((e,i)=>[e.id,i]));
    const edgeDepth=Array.from({length:HORIZON+1},(_,t)=>edges.map(e=>{
      const da=nodeDepth[t][nodeIndex.get(e.from)],db=nodeDepth[t][nodeIndex.get(e.to)];
      return round(Math.max(da,db)*.75+Math.min(da,db)*.25+(e.bridge?.015:0),3);
    }));
    const depthN=(id,t)=>nodeDepth[clamp(Math.round(t),0,HORIZON)][nodeIndex.get(id)];
    const depthE=(id,t)=>edgeDepth[clamp(Math.round(t),0,HORIZON)][edgeIndex.get(id)];
    const shut=(e,t)=>p.bridgeClosed&&e.bridge || depthE(e.id,t)>=PASSAGE_LIMIT;
    const assess=(e,start,end)=>{
      let max=0,sum=0,riskMinutes=0,closedAt=null;
      for(let t=start;t<end;t++){
        const d=depthE(e.id,t);max=Math.max(max,d);sum+=d;
        if(shut(e,t)&&closedAt===null)closedAt=t;
        if(d>=EXPOSURE_LEVEL)riskMinutes++;
      }
      return {maxDepth:round(max,3),meanDepth:round(sum/Math.max(1,end-start),3),riskMinutes,closedAt};
    };
    const arrival=(id,threshold=PASSAGE_LIMIT)=>{for(let t=0;t<=HORIZON;t++)if(depthN(id,t)>=threshold)return t;return null};
    return {nodeDepth,edgeDepth,nodeIndex,edgeIndex,depthN,depthE,shut,assess,arrival};
  }
  class Heap{
    constructor(){this.a=[]}
    push(v){const a=this.a;a.push(v);let i=a.length-1;while(i){let p=(i-1)>>1;if(a[p].score<=v.score)break;a[i]=a[p];i=p}a[i]=v}
    pop(){const a=this.a;if(!a.length)return null;const first=a[0],last=a.pop();if(a.length){let i=0;while(true){let k=i*2+1;if(k>=a.length)break;if(k+1<a.length&&a[k+1].score<a[k].score)k++;if(a[k].score>=last.score)break;a[i]=a[k];i=k}a[i]=last}return first}
    get length(){return this.a.length}
  }
  function solvePath(net,h,p,startId,startTime,people,reservations,shelterRemaining,method,targets=null){
    // Explicit time-expanded states allow waiting for an available departure slot.
    const n=net.nodes,idx=new Map(n.map((v,i)=>[v.id,i])),adj=Array.from({length:n.length},()=>[]);
    for(const e of net.edges){adj[idx.get(e.from)].push({e,to:idx.get(e.to)});adj[idx.get(e.to)].push({e,to:idx.get(e.from)})}
    const size=(HORIZON+1)*n.length,key=(i,t)=>t*n.length+i;
    const best=new Float64Array(size);best.fill(Infinity);
    const parents=Array(size),heap=new Heap(),startIdx=idx.get(startId),first=key(startIdx,startTime);
    if(startIdx===undefined||startTime>HORIZON)return null;
    best[first]=0;heap.push({i:startIdx,t:startTime,score:0,k:first});
    const isTarget=(id)=>targets?targets.includes(id):(shelterRemaining[id]||0)>=people;
    const staticStart=p.delay;
    let final=null;
    const visit=(s,i,t,c,via)=>{
      if(t>HORIZON)return;const k=key(i,t),score=s.score+c;
      if(score+1e-9<best[k]){best[k]=score;parents[k]={key:s.k,via};heap.push({i,t,score,k})}
    };
    while(heap.length){
      const s=heap.pop();if(s.score!==best[s.k])continue;
      const node=n[s.i];
      const usableTarget=targets?true:method==="shortest"?true:method==="static"?h.depthN(node.id,staticStart)<.20:h.depthN(node.id,HORIZON)<.20;
      if(isTarget(node.id)&&usableTarget){final=s;break}
      // A waiting state advances one minute. Real modelled capacities are per 5-minute
      // edge departure window, not traffic density, and do not imply operational flow.
      if(s.t<HORIZON){
        const waitDepth=method==="acei"?h.depthN(node.id,s.t):method==="static"?h.depthN(node.id,staticStart):0;
        if(method!=="acei"||waitDepth<PASSAGE_LIMIT-.035)visit(s,s.i,s.t+1,1+(method==="acei"&&waitDepth>=EXPOSURE_LEVEL?2:0),null);
      }
      for(const {e,to} of adj[s.i]){
        // An immediate U-turn is equivalent to waiting but can double-reserve the same edge/slot.
        if(parents[s.k]?.via?.edgeId===e.id)continue;
        const end=s.t+e.minutes;if(end>HORIZON || (p.bridgeClosed&&e.bridge))continue;
        const slot=e.id+"@"+Math.floor(s.t/STEP),used=reservations[slot]||0;
        if(used+people>e.capacity)continue;
        const profile=h.assess(e,s.t,end),staticDepth=h.depthE(e.id,staticStart);
        if(method==="acei"&&(profile.closedAt!==null||profile.maxDepth+.035>=PASSAGE_LIMIT))continue;
        if(method==="static"&&staticDepth>=PASSAGE_LIMIT)continue;
        let cost=e.minutes;
        if(method==="static")cost+=staticDepth>=EXPOSURE_LEVEL?e.minutes*2+staticDepth*8:staticDepth*3;
        if(method==="acei"){
          cost+=profile.riskMinutes*2.5+profile.maxDepth*10;
          const commRisk=p.outage*(profile.maxDepth+Math.max(h.depthN(node.id,s.t),h.depthN(n[to].id,end)));
          cost+=commRisk*2; // preference only; not an RF prediction.
          cost+=(used/e.capacity)*.8;
        }
        visit(s,to,end,cost,{edgeId:e.id,from:node.id,to:n[to].id,start:s.t,end,depth:profile.maxDepth,riskMinutes:profile.riskMinutes,closedAt:profile.closedAt,slot});
      }
    }
    if(!final)return null;
    const segments=[];let k=final.k;
    while(k!==first){const item=parents[k];if(!item)throw Error("Broken route predecessor");if(item.via)segments.push(item.via);k=item.key}
    segments.reverse();
    return {destination:n[final.i].id,start:segments[0]?.start??startTime,arrival:final.t,segments,cost:round(final.score,3)};
  }
  function evacuate(net,h,p,method){
    const shelters=net.nodes.filter(n=>n.type==="shelter"),shelterRemaining=Object.fromEntries(shelters.map(n=>[n.id,n.capacity])),reservations={},assignments=[];
    const pop=net.nodes.filter(n=>n.population);
    // Same vulnerability-first processing order for all baselines, then stable node ID.
    const order=pop.slice().sort((a,b)=>b.vulnerability-a.vulnerability||a.id.localeCompare(b.id));
    let total=0;
    for(const origin of order){
      total+=origin.population;
      for(let left=origin.population;left>0;){
        const people=Math.min(BATCH,left);left-=people;
        let route=method==="independent"?solvePath(net,h,p,origin.id,p.delay,people,{},Object.fromEntries(shelters.map(n=>[n.id,Infinity])),"shortest"):solvePath(net,h,p,origin.id,p.delay,people,reservations,shelterRemaining,method);
        if(route&&method!=="independent"){const need={};for(const seg of route.segments)need[seg.slot]=(need[seg.slot]||0)+people;for(const [slot,count] of Object.entries(need)){const edge=net.edges.find(e=>e.id===slot.split("@")[0]);if((reservations[slot]||0)+count>edge.capacity){route=null;break}}}
        if(!route){assignments.push({origin:origin.id,shelter:null,people,start:p.delay,arrival:null,segments:[],status:"unplanned",completed:false,exposurePersonMinutes:0});continue}
        shelterRemaining[route.destination]-=people;
        for(const seg of route.segments)reservations[seg.slot]=(reservations[seg.slot]||0)+people;
        let failureMinute=null,exposure=0;
        if(method==="independent"&&route.segments.some(seg=>reservations[seg.slot]>net.edges.find(e=>e.id===seg.edgeId).capacity))failureMinute=route.start;
        for(const seg of route.segments){
          if(failureMinute!==null)break;
          const end=seg.closedAt===null?seg.end:Math.min(seg.end,seg.closedAt);
          // Exposure is counted only for time actually simulated travelling before a
          // blockage. Stranded/unplanned people remain visible in completion counts.
          for(let t=seg.start;t<end;t++)if(h.depthE(seg.edgeId,t)>=EXPOSURE_LEVEL)exposure+=people;
          if(seg.closedAt!==null){failureMinute=seg.closedAt;break}
        }
        if(failureMinute===null&&h.depthN(route.destination,route.arrival)>=PASSAGE_LIMIT)failureMinute=route.arrival;
        // Charge time spent waiting on intermediate nodes as an explicit secondary
        // outcome; exposure metric remains road exposure alone.
        assignments.push({origin:origin.id,shelter:route.destination,people,start:route.start,arrival:route.arrival,segments:route.segments,completed:failureMinute===null,status:failureMinute===null?"arrived":"blocked",failureMinute,exposurePersonMinutes:exposure,exposurePeople:exposure>0?people:0,maxDepth:round(Math.max(0,...route.segments.map(s=>s.depth)),3)});
      }
    }
    const completed=assignments.filter(a=>a.completed),evacuated=completed.reduce((sum,a)=>sum+a.people,0),
      blocked=assignments.filter(a=>a.status==="blocked").reduce((sum,a)=>sum+a.people,0),
      unplanned=assignments.filter(a=>a.status==="unplanned").reduce((sum,a)=>sum+a.people,0);
    const personTimes=[];for(const a of completed)for(let i=0;i<a.people;i++)personTimes.push(a.arrival-p.delay);
    personTimes.sort((a,b)=>a-b);
    const shelterLoads=shelters.map(n=>({id:n.id,label:n.label,capacity:n.capacity,people:completed.filter(a=>a.shelter===n.id).reduce((s,a)=>s+a.people,0),reserved:n.capacity-shelterRemaining[n.id]}));
    const peakUtilization=Math.max(0,...Object.entries(reservations).map(([k,v])=>v/net.edges.find(e=>e.id===k.split("@")[0]).capacity));
    return {method,totalPeople:total,evacuated,unassigned:total-evacuated,blocked,unplanned,planned:total-unplanned,
      exposed:assignments.reduce((s,a)=>s+(a.exposurePeople||0),0),
      exposurePersonMinutes:assignments.reduce((s,a)=>s+a.exposurePersonMinutes,0),
      meanTravelMinutes:personTimes.length?round(personTimes.reduce((s,t)=>s+t,0)/personTimes.length):null,
      p95TravelMinutes:personTimes.length?personTimes[Math.ceil(personTimes.length*.95)-1]:null,
      makespanMinutes:personTimes.length?personTimes.at(-1):null,
      shelterOverload:shelterLoads.reduce((s,n)=>s+Math.max(0,n.people-n.capacity),0),
      peakUtilization:round(peakUtilization,3),assignments,shelterLoads};
  }
  function rescuePlan(net,h,p,result,strategy="priority"){
    const nodes=net.nodes,teams=nodes.filter(n=>n.type==="team").map((n,i)=>({id:"T"+(i+1),nodeId:n.id,status:"available",availableAt:p.delay}));
    const missions=nodes.filter(n=>n.population).map((n,i)=>{
      const unmet=result.assignments.filter(a=>a.origin===n.id&&!a.completed).reduce((s,a)=>s+a.people,0),inaccessibleAt=h.arrival(n.id),
        urgency=inaccessibleAt===null?0:clamp(1-inaccessibleAt/90,0,1),
        priority=round(100*(.48*n.vulnerability+.32*urgency+.20*clamp(unmet/n.population,0,1)),1);
      return {id:"M"+(i+1),nodeId:n.id,label:n.label,priority,peopleUnmet:unmet,inaccessibleAt,assignedTeam:null,etaMinutes:null,status:"unassigned"};
    }).filter(m=>m.peopleUnmet>0||m.inaccessibleAt!==null).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
    if(strategy==="fcfs"||strategy==="nearest")missions.sort((a,b)=>a.id.localeCompare(b.id));
    const reservation={};
    for(const m of missions){
      const options=[];
      for(const team of teams){
        const r=solvePath(net,h,p,team.nodeId,team.availableAt,1,reservation,{},"acei",[m.nodeId]);
        if(r&&h.depthN(m.nodeId,r.arrival)<PASSAGE_LIMIT-.035)options.push({team,r});
      }
      options.sort((a,b)=>strategy==="nearest"?(a.r.arrival-a.team.availableAt)-(b.r.arrival-b.team.availableAt)||a.team.id.localeCompare(b.team.id):a.r.arrival-b.r.arrival||a.team.id.localeCompare(b.team.id));
      if(!options.length)continue;
      const {team,r}=options[0];m.assignedTeam=team.id;m.etaMinutes=r.arrival-p.delay;m.status="model assignment";m.segments=r.segments;
      // Allow a team to be re-used only after an explicit synthetic service time.
      team.nodeId=m.nodeId;team.availableAt=Math.min(HORIZON,r.arrival+12);team.status="assigned";
      for(const s of r.segments)reservation[s.slot]=(reservation[s.slot]||0)+1;
    }
    return {missions,teams,notes:"Illustrative human-supervised dispatch planning. ETA includes waiting; fixed 12 min service time. No personnel tracked or notified."};
  }
  function signalZero(net,h,p,s){
    // Every grid node has a hypothetical relay. Neighbor communication topology is not an
    // RF coverage prediction. Outage controls deterministic intermittent contact intensity.
    const relays=net.nodes.map(n=>({id:n.id,nodeId:n.id,label:n.label})),links=net.edges.map(e=>({id:e.id,from:e.from,to:e.to,available:true}));
    const stores=new Map(relays.map(r=>[r.id,new Set()])),all=new Map(),events=[],deliveredAt=new Map(),acknowledgedAt=new Map(),tallies=[];
    const sourceNodes=net.nodes.filter(n=>n.population);
    const destination=net.nodes.find(n=>n.type==="team").id;
    const messages=sourceNodes.map((n,i)=>({id:"SOS-"+(i+1),origin:n.id,destination,created:p.delay+i*2,ttl:55,priority:round(n.vulnerability*100),kind:"SOS"}));
    const linkAt=(e,t)=>{
      const depth=Math.max(h.depthN(e.from,t),h.depthN(e.to,t));
      const cascade=clamp(depth*.35,0,.32);
      const disruption=clamp(p.outage*.84+cascade,0,.95);
      const permanent=hash("offline",s.seed,e.id)<p.outage*.25;
      return !permanent&&hash("contact",s.seed,e.id,Math.floor(t/STEP))>=disruption;
    };
    const backlog=(id,t)=>[...stores.get(id)].map(x=>all.get(x)).filter(m=>m && t<m.created+m.ttl).sort((a,b)=>b.priority-a.priority||a.created-b.created||a.id.localeCompare(b.id));
    for(let t=0;t<=HORIZON;t+=STEP){
      for(const m of messages)if(m.created<=t&&!all.has(m.id)){all.set(m.id,m);stores.get(m.origin).add(m.id);events.push({minute:t,type:"created",messageId:m.id,from:m.origin,to:m.origin})}
      for(const [node,set] of stores)for(const id of set){const m=all.get(id);if(t>=m.created+m.ttl)set.delete(id)}
      // Lock input queues at the beginning of tick: a packet can traverse max one hop/tick.
      // Each directed contact transfers max one prioritized unseen packet per tick.
      const pending=[],snap=new Map(relays.map(r=>[r.id,backlog(r.id,t)]));
      for(const e of links)if(linkAt(e,t)){
        for(const [from,to] of [[e.from,e.to],[e.to,e.from]]){
          const m=snap.get(from).find(m=>!stores.get(to).has(m.id));
          if(m)pending.push({m,from,to});
        }
      }
      for(const {m,from,to} of pending){
        if(stores.get(to).has(m.id))continue; // dedup including simultaneous copies
        stores.get(to).add(m.id);events.push({minute:t,type:"relay",messageId:m.id,from,to});
        if(to===m.destination){
          if(m.kind==="SOS"&&!deliveredAt.has(m.id)){
            deliveredAt.set(m.id,t);events.push({minute:t,type:"delivered",messageId:m.id,from,to});
            const ack={id:"ACK-"+m.id,origin:to,destination:m.origin,created:t,ttl:40,priority:110,kind:"ACK",for:m.id};
            all.set(ack.id,ack);stores.get(to).add(ack.id);
          }else if(m.kind==="ACK"&&!acknowledgedAt.has(m.for)){
            acknowledgedAt.set(m.for,t);events.push({minute:t,type:"acknowledged",messageId:m.for,from,to});
          }
        }
      }
      tallies.push({minute:t,delivered:deliveredAt.size,acknowledged:acknowledgedAt.size,availableLinks:links.filter(e=>linkAt(e,t)).length});
    }
    const records=messages.map(m=>({...m,deliveredAt:deliveredAt.get(m.id)??null,acknowledgedAt:acknowledgedAt.get(m.id)??null,status:acknowledgedAt.has(m.id)?"acknowledged":deliveredAt.has(m.id)?"delivered":"expired"}));
    for(const m of records.filter(m=>m.status==="expired"))events.push({minute:Math.ceil((m.created+m.ttl)/STEP)*STEP,type:"expired",messageId:m.id,from:m.origin,to:m.destination});
    const delivered=records.filter(m=>m.deliveredAt!==null);
    return {messages:records.length,records,delivered:delivered.length,acknowledged:acknowledgedAt.size,expired:records.filter(m=>m.status==="expired").length,
      meanLatency:delivered.length?round(delivered.reduce((a,m)=>a+m.deliveredAt-m.created,0)/delivered.length):null,
      relays,links:links.map(e=>({...e,available:linkAt(e,p.delay)})),events:events.sort((a,b)=>a.minute-b.minute),timeline:tallies,
      notes:"Synthetic store-and-forward contacts; priorities, deduplication, expiry and ACK tested in software. No Bluetooth/Wi-Fi radio connection, no encryption, no message transmitted."};
  }
  function simulate(options={}){
    const params=parameters(options),base=scenarios.find(s=>s.id===params.scenarioId),scenario={...base,seed:base.seed+params.seedOffset},net=makeNetwork(scenario,params),h=makeHazard(scenario,params,net);
    const shortest=evacuate(net,h,params,"shortest"),stat=evacuate(net,h,params,"static"),acei=evacuate(net,h,params,"acei");
    const signal=signalZero(net,h,params,scenario),rescue=rescuePlan(net,h,params,acei);
    const timeline=[];
    for(let minute=0;minute<=HORIZON;minute+=STEP){
      const vehicles=[];
      for(const a of acei.assignments){
        if(a.failureMinute!==null&&a.failureMinute!==undefined&&minute>=a.failureMinute)continue;
        for(const seg of a.segments)if(minute>=seg.start&&minute<seg.end){vehicles.push({from:seg.from,to:seg.to,progress:round((minute-seg.start)/(seg.end-seg.start),3),people:a.people,edgeId:seg.edgeId});break}
      }
      let exposed=0;
      for(const a of acei.assignments){
        if(a.segments.some(seg=>{const last=Math.min(minute,seg.end,a.failureMinute??HORIZON);for(let t=seg.start;t<last;t++)if(h.depthE(seg.edgeId,t)>=EXPOSURE_LEVEL)return true;return false}))exposed+=a.people;
      }
      const radio=signal.timeline.find(t=>t.minute===minute);
      timeline.push({minute,depths:Object.fromEntries(net.nodes.map(n=>[n.id,h.depthN(n.id,minute)])),
        floodedEdges:net.edges.filter(e=>h.depthE(e.id,minute)>=EXPOSURE_LEVEL).map(e=>e.id),
        closedEdges:net.edges.filter(e=>h.shut(e,minute)).map(e=>e.id),
        evacuated:acei.assignments.filter(a=>a.completed&&a.arrival<=minute).reduce((s,a)=>s+a.people,0),exposed,vehicles,
        deliveries:radio?.delivered||0,acknowledged:radio?.acknowledged||0,availableLinks:radio?.availableLinks??0});
    }
    return {scenario,params,nodes:net.nodes,edges:net.edges,timeline,results:{shortest,static:stat,acei},assignments:acei.assignments,rescue,signal,
      evidence:[{name:"Synthetic 5×5 transport network",type:"simulated",note:"Illustrative road, population, terrain and shelter values; no real locations or capacities used."},{name:"Illustrative water-stage model",type:"simulated",note:"Analytic rising-water curve with spatial attenuation; metres are scenario units, not measured or hydraulic predictions."},{name:"Time-expanded path / capacity heuristic",type:"computed",note:"Dynamic route scoring with a 0.035 m model margin; common population, capacities and starting time for comparator methods."},{name:"Disruption-tolerant contact model",type:"simulated",note:"Deterministic contact windows with store-and-forward, priority, expiry and acknowledgements; not device networking."}],
      limitations:"Research demonstration only. All topology, flood depths, hazard thresholds, populations, road/shelter capacities, crew positions and contact windows are invented scenario assumptions. No calibration against real hazards. No safety certification or actual evacuation advice. Capacity is a 5-minute departure quota not measured traffic. Exposure counts simulated road time only, not all harm. Methods are sequential heuristics; no global optimum claim. SignalZero is a simulation, not emergency communication. Directly compare completion and exposure to avoid rewarding impossible evacuation."};
  }
  let benchmarkCache=null;
  function benchmark(){
    if(benchmarkCache)return JSON.parse(JSON.stringify(benchmarkCache));
    const experiments=[
      {id:"urban",label:"Urban rising water",scenarioId:"mumbai",rainfall:1,delay:0,shelterScale:1,outage:.25},
      {id:"bridge",label:"Bridge outage",scenarioId:"patna",rainfall:1.25,delay:10,bridgeClosed:true,shelterScale:1,outage:.4},
      {id:"capacity",label:"Shelter shortage",scenarioId:"guwahati",rainfall:.8,delay:5,shelterScale:.65,outage:.5},
      {id:"severe",label:"Severe delayed departure",scenarioId:"mumbai",rainfall:2.5,delay:35,bridgeClosed:true,shelterScale:.5,outage:.95},
      {id:"mild",label:"Mild / low exposure",scenarioId:"mumbai",rainfall:.5,delay:0,shelterScale:1,outage:0}
    ];
    const rows=experiments.map(e=>{
      const r=simulate(e);
      const metrics={};for(const [k,v] of Object.entries(r.results)){const {assignments,shelterLoads,...m}=v;metrics[k]=m}
      return {id:e.id,label:e.label,scenarioId:e.scenarioId,params:r.params,results:metrics,signal:{messages:r.signal.messages,delivered:r.signal.delivered,acknowledged:r.signal.acknowledged,expired:r.signal.expired}};
    });
    benchmarkCache=rows;return JSON.parse(JSON.stringify(rows));
  }
  function evaluate(options={}){
    const start=performance.now(),r=simulate(options),p=r.params,s=r.scenario,net=makeNetwork(s,p),h=makeHazard(s,p,net);
    const independent=evacuate(net,h,p,"independent");
    const rescues={priority:r.rescue,fcfs:rescuePlan(net,h,p,r.results.acei,"fcfs"),nearest:rescuePlan(net,h,p,r.results.acei,"nearest")};
    const rescueMetrics=Object.fromEntries(Object.entries(rescues).map(([key,v])=>{
      const served=v.missions.filter(x=>x.assignedTeam),et=served.map(x=>x.etaMinutes);
      return [key,{requests:v.missions.length,assigned:served.length,unserved:v.missions.length-served.length,meanETA:et.length?round(et.reduce((a,b)=>a+b,0)/et.length):null,priorityWeightedETA:served.length?round(served.reduce((a,b)=>a+b.etaMinutes*b.priority,0)/Math.max(1,served.reduce((a,b)=>a+b.priority,0))):null}];
    }));
    const metrics=x=>{const {assignments,shelterLoads,...m}=x;return {...m,zoneCompletion:net.nodes.filter(n=>n.population).map(n=>({zone:n.label,people:n.population,completed:assignments.filter(a=>a.origin===n.id&&a.completed).reduce((a,b)=>a+b.people,0)}))}};
    const cascade=r.timeline.map(f=>({minute:f.minute,blockedRoads:f.closedEdges.length,coverageLost:net.edges.length-f.availableLinks,unservedPeople:r.results.acei.totalPeople-f.evacuated}));
    return {params:p,scenario:s.name,results:{...Object.fromEntries(Object.entries(r.results).map(([k,v])=>[k,metrics(v)])),independent:metrics(independent)},rescue:rescueMetrics,cascade,elapsedMs:round(performance.now()-start),assumptions:"Synthetic sensitivity experiment. Independent baseline requests uncapped shortest routes simultaneously; over-quota batches are blocked, not queued. Capacity-aware methods reserve departures. Rescue baselines share feasible paths and model service time. Zone completion is geographic disparity, not demographic fairness."};
  }
  root.ACEI=Object.freeze({version:"0.4-research",scenarios:scenarios.map(s=>({id:s.id,name:s.name,description:s.description,center:s.center.slice()})),run:simulate,benchmark,evaluate,constants:Object.freeze({HORIZON,STEP,BATCH,PASSAGE_LIMIT,EXPOSURE_LEVEL})});
})(typeof window!=="undefined"?window:globalThis);
