/* TerraGuard operational research views.
 * All scenario data comes from ACEI.run; real geographical tiles are only contextual.
 * No actual emergency requests, vehicles, road closures, shelters, or radio links are asserted.
 */
(() => {
'use strict';
const q=(id)=>document.getElementById(id);
const E=(s)=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=(v,d=0)=>Number.isFinite(Number(v))&&v!==null?Number(v).toLocaleString('en-IN',{maximumFractionDigits:d}):'—';
const i=(name)=>'<i data-lucide="'+name+'"></i>';
const T=(a,b)=>S.opt.language==='hi'?b:a;
const status=(label,tone='blue')=>'<span class="tgm-tag '+tone+'">'+E(label)+'</span>';
const label=(title,value,detail,icon='activity',tone='blue')=>'<div class="tgm-stat"><div class="tgm-stat-icon '+tone+'">'+i(icon)+'</div><div><small>'+E(title)+'</small><strong>'+E(value)+'</strong><span>'+E(detail)+'</span></div></div>';
const S={mode:null,opt:{},params:{scenarioId:null,rainfall:1,delay:0,bridgeClosed:false,shelterScale:1,outage:.25},data:null,frame:0,play:null,map:null,tile:null,layers:null,mapKind:'schematic',camera:null,modelView:{x:0,y:0,w:800,h:450},reviewed:new Set,selectedMission:null,benchmark:null,cleanupCinema:null};
const names={shortest:'Shortest path',static:'Static hazard-aware',acei:'ACEI time-dependent'};
function sc(){return S.data?.scenario||ACEI.scenarios.find(x=>x.id===S.params.scenarioId)||ACEI.scenarios[0]}
function run(){
 S.params.scenarioId=S.params.scenarioId||ACEI.scenarios[0].id;
 S.data=ACEI.run({...S.params});S.frame=Math.min(S.frame,Math.max(0,S.data.timeline.length-1));
 if(!S.data.rescue?.missions?.some(x=>x.id===S.selectedMission))S.selectedMission=S.data.rescue?.missions?.[0]?.id??null;
 return S.data;
}
function frame(){return S.data.timeline[S.frame]||S.data.timeline[0]}
function ace(){return S.data.results.acei}
function sumPopulation(){return S.data.nodes.reduce((a,b)=>a+(b.population||0),0)}
function byId(id){return S.data.nodes.find(x=>x.id===id)}
function metricRow(name,value,detail){return '<div class="tgm-keyrow"><span>'+E(name)+'</span><strong>'+E(value)+'</strong><small>'+E(detail)+'</small></div>'}
function btn(label,icon,action,classes='',attrs=''){return '<button class="tgm-btn '+classes+'" data-do="'+action+'" '+attrs+'>'+i(icon)+'<span>'+E(label)+'</span></button>'}
function head(mode,subtitle,icon,extra=''){
 return '<div class="tgm-head"><div class="tgm-title"><div class="tgm-title-icon">'+i(icon)+'</div><div><p class="tgm-kicker">TerraGuard Nexus / '+E(T('Research workspace','अनुसंधान कार्यक्षेत्र'))+'</p><h1>'+E(mode)+'</h1><p>'+E(subtitle)+'</p></div></div><div class="tgm-head-actions">'+extra+btn(T('Change mode','मोड बदलें'),'layout-grid','home')+'</div></div>';
}
function note(text){return '<div class="tgm-notice">'+i('info')+'<div><b>'+E(T('Research simulation · not live emergency data','अनुसंधान सिमुलेशन · वास्तविक आपातकालीन डेटा नहीं'))+'</b><p>'+E(text)+'</p></div></div>'}
function panel(title,detail,content,action=''){return '<section class="tgm-panel"><header><div><h2>'+E(title)+'</h2>'+(detail?'<p>'+E(detail)+'</p>':'')+'</div>'+action+'</header>'+content+'</section>'}
function scenarioSelect(){
 return '<label class="tgm-field">'+E(T('Study scenario','अध्ययन परिदृश्य'))+'<select id="tgmScenario" aria-label="Scenario">'+ACEI.scenarios.map(a=>'<option value="'+E(a.id)+'" '+(a.id===S.params.scenarioId?'selected':'')+'>'+E(a.name)+'</option>').join('')+'</select></label>';
}
function controls(){
 const p=S.params; const rng=(id,l,value,min,max,step,fmt)=>'<label class="tgm-control"><div><span>'+E(l)+'</span><output id="'+id+'Val">'+E(fmt(value))+'</output></div><input id="'+id+'" type="range" value="'+value+'" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+E(l)+'"></label>';
 return '<div class="tgm-controls">'+scenarioSelect()+rng('tgmRain',T('Rainfall multiplier','वर्षा गुणक'),p.rainfall,.5,2.5,.1,v=>Number(v).toFixed(1)+'×')+rng('tgmDelay',T('Departure delay','प्रस्थान में देरी'),p.delay,0,45,5,v=>v+' min')+rng('tgmCapacity',T('Shelter capacity','आश्रय क्षमता'),p.shelterScale,.35,1.2,.05,v=>Math.round(v*100)+'%')+rng('tgmOutage',T('Relay outage','रिले बाधा'),p.outage,0,1,.05,v=>Math.round(v*100)+'%')+'<label class="tgm-check"><input id="tgmBridge" type="checkbox" '+(p.bridgeClosed?'checked':'')+'><div><b>'+T('Bridge unavailable','पुल अनुपलब्ध')+'</b><small>'+T('Synthetic road closure','काल्पनिक सड़क बंद')+'</small></div></label><div class="tgm-control-actions">'+btn(T('Run scenario','परिदृश्य चलाएँ'),'play-circle','rerun','solid')+btn(T('Reset','रीसेट'),'rotate-ccw','reset')+'</div></div>';
}
function chartMetric(key,title,unit,lower=false){
 const methods=['shortest','static','acei'];const vals=methods.map(m=>S.data.results[m]?.[key]==null?NaN:Number(S.data.results[m][key]));const max=Math.max(1,...vals.filter(Number.isFinite));const sorted=vals.map((v,j)=>({v,j})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>lower?a.v-b.v:b.v-a.v);const best=sorted[0]?.v;
 return '<div class="tgm-chart-metric"><div class="tgm-chart-title"><b>'+E(title)+'</b><small>'+E(unit)+(lower?' · lower is better':' · higher is better')+'</small></div>'+methods.map((m,j)=>{const v=vals[j],width=Number.isFinite(v)?Math.max(1.5,v/max*100):0;return '<div class="tgm-bar-row"><span>'+E(names[m])+'</span><div class="tgm-bar-bg"><div class="tgm-bar '+m+'" style="width:'+Math.min(100,width)+'%"></div></div><b>'+n(v,1)+(v===best?' <i data-lucide="check"></i>':'')+'</b></div>'}).join('')+'</div>';
}
function shelterList(){
 const loads=ace().shelterLoads||[];return '<div class="tgm-shelters">'+loads.map(s=>{let v=Number(s.people),c=Number(s.capacity),p=c?Math.round(100*v/c):0;return '<div><div class="tgm-flex-between"><b>'+E(byId(s.id)?.label||s.id)+'</b><strong>'+n(v)+' / '+n(c)+'</strong></div><div class="tgm-cap"><span style="width:'+Math.min(100,p)+'%;background:'+(p>100?'#d64545':p>=90?'#d79a32':'#3b9bc7')+'"></span></div><small>'+p+'% model capacity</small></div>'}).join('')+'</div>';
}
function missionCard(m){
 const priority=typeof m.priority==='number'?m.priority: m.priority||'—';
 const assigned=m.assignedTeam||T('Unassigned','अनावंटित'),sel=S.selectedMission===m.id;
 return '<button data-mission="'+E(m.id)+'" class="tgm-mission '+(sel?'selected':'')+'"><div class="tgm-mission-top"><span class="tgm-mission-icon">'+i('crosshair')+'</span><div><b>'+E(byId(m.nodeId)?.label||m.nodeId)+'</b><small>Mission '+E(m.id)+'</small></div><span class="tgm-tag amber">'+E(typeof priority==='number'?n(priority,1):priority)+'</span></div><div class="tgm-mission-bottom"><span>'+i('users')+E(assigned)+'</span><span>'+i('clock-3')+n(m.etaMinutes)+' min</span></div>'+ (S.reviewed.has(m.id)?'<div class="tgm-reviewed">'+i('check-circle')+' Reviewed by operator (local)</div>':'')+'</button>';
}
function mapLegend(){
 return S.mapKind==='schematic'?'<span>'+i('users-round')+' '+T('Request zone','अनुरोध क्षेत्र')+'</span><span>'+i('house')+' '+T('Shelter','आश्रय')+'</span><span>'+i('ambulance')+' '+T('Team base','दल केंद्र')+'</span><span><b class="tgm-line-key selected"></b>'+T('Selected model route','चयनित मॉडल मार्ग')+'</span><span><b class="tgm-line-key exposed"></b>'+T('Exposed','जोखिम')+'</span><span><b class="tgm-line-key closed"></b>'+T('Closed','बंद')+'</span>':'<span><b class="tgm-area-key"></b>'+T('Illustrative study area','उदाहरण अध्ययन क्षेत्र')+'</span><span>'+i('map')+' '+T('Real mapped roads','वास्तविक मानचित्र सड़कें')+'</span>';
}
function mapCaption(){
 return S.mapKind==='schematic'?T('SIMULATION · no real road geometry','सिमुलेशन · वास्तविक सड़कें नहीं'):T('GEOGRAPHIC CONTEXT · no live incidents','भौगोलिक संदर्भ · लाइव घटनाएँ नहीं');
}
function missionBrief(){
 const m=S.data.rescue?.missions?.find(x=>x.id===S.selectedMission),node=m&&byId(m.nodeId);
 if(S.mode!=='rescue'||!m||!node)return '';
 return '<div class="tg-mission-brief"><div class="tg-brief-symbol">'+i('siren')+'</div><div class="tg-brief-main"><b>'+E(node.label)+' · '+E(T('Model rescue request','मॉडल बचाव अनुरोध'))+'</b><small>'+E(T('Illustrative zone; no verified physical address','काल्पनिक क्षेत्र; वास्तविक पता सत्यापित नहीं'))+'</small></div><div class="tg-brief-stat"><small>'+E(T('Priority','प्राथमिकता'))+'</small><strong>'+n(m.priority,1)+'</strong></div><div class="tg-brief-stat"><small>'+E(T('Assigned team','सुझाया दल'))+'</small><strong>'+E(m.assignedTeam||T('Unassigned','अनावंटित'))+'</strong></div><div class="tg-brief-stat"><small>'+E(T('Model ETA','मॉडल समय'))+'</small><strong>'+n(m.etaMinutes)+' min</strong></div>'+(S.mapKind==='schematic'?'':btn(T('View mission plan','मिशन योजना देखें'),'route','viewplan',''))+'</div>';
}
function timelineMap(){
 const model=S.mapKind==='schematic';
 return '<div class="tgm-mapwrap '+(model?'is-model':'')+'"><div id="tgmMap" class="tgm-map" aria-label="Research scenario geography"></div><div class="tgm-map-chrome"><div class="tgm-layer-pills"><button data-layer="street" class="'+(S.mapKind==='street'?'selected':'')+'">'+i('map')+' '+T('Streets','सड़कें')+'</button><button data-layer="sat" class="'+(S.mapKind==='sat'?'selected':'')+'">'+i('satellite')+' '+T('Satellite','उपग्रह')+'</button><button data-layer="schematic" class="'+(model?'selected':'')+'">'+i('route')+' '+T('Mission plan','मिशन योजना')+'</button></div><div class="tgm-map-side"><button class="tgm-map-reset" data-do="mapreset" title="'+E(T('Reset map view','मानचित्र रीसेट'))+'">'+i('scan')+'</button><div class="tgm-time-badge">'+i('clock')+'<span id="tgmMapMinute">T+ '+n(frame().minute)+' min</span></div></div></div><div class="tgm-model-zoom"><button data-do="modelplus" title="Zoom in">'+i('plus')+'</button><button data-do="modelminus" title="Zoom out">'+i('minus')+'</button></div><div class="tg-map-instruction"><span>'+E(T('Scroll to zoom · drag to pan','स्क्रॉल से ज़ूम · खींचें'))+'</span><b id="tgmZoomReadout"></b></div><div id="tgmMapDetail" class="tgm-map-detail"><b>'+E(sc().name)+'</b><small>'+E(mapCaption())+'</small></div><div id="tgmMapLegend" class="tgm-map-legend">'+mapLegend()+'</div></div><div id="tgmMissionBrief">'+missionBrief()+'</div><div class="tgm-timeline"><button class="tgm-play" data-do="play" aria-label="Play timeline">'+i('play')+'</button><div><div class="tgm-flex-between"><b id="tgmTimelineLabel">T+ '+n(frame().minute)+' min</b><small id="tgmFrameTotal">'+n(S.data.timeline.at(-1).minute)+' min horizon</small></div><input type="range" id="tgmScrub" min="0" max="'+(S.data.timeline.length-1)+'" step="1" value="'+S.frame+'" aria-label="Scenario timeline"></div><button class="tgm-icon-btn" data-do="rewind" aria-label="Reset timeline">'+i('rewind')+'</button></div><div class="tgm-frame-stats"><div><span>'+T('Evacuated by this time','इस समय तक निकाले गए')+'</span><b id="tgmFrameEvacuated">'+n(frame().evacuated)+'</b></div><div><span>'+T('Exposed so far','अब तक जोखिम में')+'</span><b id="tgmFrameExposure">'+n(frame().exposed)+'</b></div><div><span>'+T('Closed model roads','मॉडल मार्ग बंद')+'</span><b id="tgmFrameClosed">'+n(frame().closedEdges?.length)+'</b></div></div><div class="tgm-mapnote">'+i('info')+'<span>'+E(T('Street and satellite views show real geography only. The mission plan visualizes the synthetic network, hazard levels and computed assignments. For mapped road navigation, use Citizen Safety.','सड़क और उपग्रह दृश्य वास्तविक भूगोल दिखाते हैं। मिशन योजना काल्पनिक नेटवर्क, खतरे और गणना दिखाती है। वास्तविक भवन और मार्ग के लिए एटलस खोलें।'))+'</span></div>';
}
function synopsis(){
 const a=ace(),s=S.data.signal||{},f=frame();return '<div class="tgm-stat-row">'+label(T('Evacuees assigned','आवंटित निकासी'),n(a.evacuated),n(sumPopulation())+' model residents','users')+label(T('Exposure','जोखिम संपर्क'),n(a.exposed),'simulated people','waves','amber')+label(T('Shelter overload','आश्रय अधिभार'),n(a.shelterOverload),'model residents','house')+label(T('Messages delivered','संदेश पहुँचे'),n(s.delivered)+'/'+n(s.messages),'SignalZero simulation','radio-tower')+'</div>';
}
function signalContent(){
 const s=S.data.signal||{}, events=s.events||[]; const cur=frame().minute;
 return '<div class="tgm-signal"><div class="tgm-signal-head"><div class="tgm-signal-count"><strong><span id="tgmSignalDelivered" style="color:inherit;font:inherit">'+n(frame().deliveries)+'</span><span>/'+n(s.messages)+'</span></strong><small>Messages delivered</small></div><div class="tgm-signal-count"><strong id="tgmSignalAck">'+n(frame().acknowledged)+'</strong><small>Acknowledged</small></div><div class="tgm-signal-count"><strong>'+n(s.expired)+'</strong><small>Expired at horizon</small></div></div><div id="tgmSignalGraph" class="tgm-signal-graph"></div><div class="tgm-flex-between"><span>Available links now</span><b id="tgmSignalLinks">'+n(frame().availableLinks)+'</b></div><p class="tgm-muted">Each message shows its simulated position in the delivery process at the selected time. No physical radio connection is claimed.</p><div class="tgm-flex-between"><span>'+i('clock-3')+' Mean latency at horizon</span><b>'+n(s.meanLatency,1)+' min</b></div><div class="tgm-eventlog" id="tgmSignalEvents">'+events.filter(e=>e.minute<=cur).slice(-4).reverse().map(e=>'<div><span class="tgm-event-dot"></span><time>T+'+n(e.minute)+'</time><span>'+E(e.type)+' '+E(e.messageId||'')+'</span></div>').join('')+'</div><p class="tgm-muted">Store-and-forward model only. No actual peer discovery or message delivery.</p></div>';
}
function benchmarkContent(){
 if(!S.benchmark)return '<div class="tgm-pad"><p class="tgm-muted">Run the deterministic benchmark on multiple independent scenario presets. Outcomes are simulated; they do not establish real-world safety.</p>'+btn('Run reproducible benchmark','flask-conical','benchmark','solid')+'</div>';
 const m=['shortest','static','acei'];return '<div class="tgm-benchmark"><div class="tgm-bench-actions">'+btn('Rerun','refresh-cw','benchmark')+btn('Export results','download','exportbench')+'</div><div class="tgm-table-scroll"><table><thead><tr><th>Scenario / method</th><th>Evacuated</th><th>Exposure person-min</th><th>Mean travel min</th><th>Not assigned</th></tr></thead><tbody>'+S.benchmark.map(r=>m.map((k,j)=>'<tr class="'+(k==='acei'?'acei':'')+'"><td>'+E(j===0?r.label:'')+'<small>'+E(names[k])+'</small></td><td>'+n(r.results[k].evacuated)+'</td><td>'+n(r.results[k].exposurePersonMinutes,1)+'</td><td>'+n(r.results[k].meanTravelMinutes,1)+'</td><td>'+n(r.results[k].unassigned)+'</td></tr>').join('')).join('')+'</tbody></table></div><p class="tgm-muted">Same assumptions for all methods within a scenario. Compare outcomes and trade-offs jointly; this is not historical validation.</p></div>';
}
function downloadJSON(name,data){const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function command(){
 return '<div class="tgm-page command">'+head(T('Disaster Command Center','आपदा कमांड सेंटर'),T('Multi-hazard scenario laboratory · decision intelligence','बहु-आपदा परिदृश्य प्रयोगशाला'),'radar',btn(T('Switch theme','थीम बदलें'),'moon','theme'))+note(T('Explore a reproducible flood research model, with user-selected assumptions. Live weather and real road navigation are available in Citizen Safety.','काल्पनिक मान्यताओं के साथ बाढ़ मॉडल का अध्ययन करें। वास्तविक मौसम और मार्ग नागरिक सुरक्षा में हैं।'))+synopsis()+
 '<div class="tgm-command-grid"><div class="tgm-column">'+panel(T('Geospatial scenario','भौगोलिक परिदृश्य'),T('Real geography · separate time-evolving model','वास्तविक भूगोल · अलग समय आधारित मॉडल'),timelineMap(),status('Model only','amber'))+panel(T('Evacuation strategy benchmark','निकासी रणनीति तुलना'),'Same model and population; outcome varies by method', '<div class="tgm-charts">'+chartMetric('evacuated','People assigned/evacuated','people')+chartMetric('exposurePersonMinutes','Person-time in hazard','person-minutes',true)+chartMetric('shelterOverload','Shelter overload','people',true)+chartMetric('meanTravelMinutes','Mean journey','minutes',true)+'</div><p class="tgm-muted tgm-pad">These are simulations, not validated evacuation performance. Lower exposure may involve more travel or unassigned residents. Always compare all metrics.</p>')+panel('Reproducible benchmark suite','Multiple model scenarios', '<div id="tgmBenchmark">'+benchmarkContent()+'</div>',btn('Export scenario','download','export'))+panel(T('Scenario evidence','परिदृश्य साक्ष्य'),'Data lineage and limits','<div class="tgm-evidence"><div><b>Geographic context</b><p>Actual map tiles. Synthetic model topology is not fitted to actual roads.</p></div><div><b>Hazard model</b><p>Deterministic illustrative time-varying exposure; no hydraulic or official warning validation.</p></div><div><b>AI inference</b><p>The workspace assistant can explain model results through the connected AI model. Scenario calculations remain deterministic, not LLM output.</p></div><div><b>Safety</b><p>Decision-support research only; do not issue evacuations based on this scenario.</p></div></div>')+'</div><div class="tgm-column">'+panel(T('Counterfactual controls','परिदृश्य नियंत्रण'),T('Change assumptions, then run','मान्यताएँ बदलें और चलाएँ'),controls(),status('ACEI','blue'))+panel(T('Shelter allocation','आश्रय आवंटन'),'Simulated occupancy and capacity',shelterList())+panel('SignalZero','Peer-relay simulation',signalContent(),status('Simulated','amber'))+panel(T('Rescue coordination','बचाव समन्वय'),'Mission planning based on same hazard model', '<div class="tgm-pad">'+metricRow('Missions',n(S.data.rescue?.missions?.length),'')+metricRow('Teams',n(S.data.rescue?.teams?.length),'')+btn(T('Open rescue workspace','बचाव कार्यक्षेत्र'),'ambulance','rescue','solid')+'</div>')+'</div></div></div>';
}
function rescue(){
 const missions=S.data.rescue?.missions||[], teams=S.data.rescue?.teams||[];
 const assigned=missions.filter(x=>x.assignedTeam).length;
 let m=missions.find(x=>x.id===S.selectedMission)||missions[0];
 return '<div class="tgm-page rescue">'+head(T('Rescue Operations','बचाव संचालन'),T('Prioritize illustrative requests and inspect access constraints','काल्पनिक अनुरोधों को प्राथमिकता दें'),'life-buoy')+note(T('Mission queue, teams and routes are model outputs, not actual incoming SOS calls or available responders. No dispatch or tracking connection is active.','मिशन और टीमें मॉडल परिणाम हैं; कोई वास्तविक बचाव कॉल नहीं।'))+'<div class="tgm-stat-row">'+label(T('Mission queue','मिशन कतार'),n(missions.length),'scenario requests','siren','amber')+label(T('Suggested assignments','सुझाये आवंटन'),n(assigned),'human review needed','clipboard-check')+label(T('Teams in model','मॉडल टीमें'),n(teams.length),'illustrative resources','users')+label(T('Peer deliveries','संदेश पहुँचे'),n(S.data.signal?.delivered),'simulation only','radio-tower')+'</div>'+
 '<div class="tgm-rescue-grid"><div class="tgm-column">'+panel(T('Request queue','अनुरोध कतार'),T('Model priority / ETA','मॉडल प्राथमिकता / समय'),'<div class="tgm-queue">'+missions.map(missionCard).join('')+'</div>')+panel(T('Scenario','परिदृश्य'),'Change the scenario in command center','<div class="tgm-pad">'+scenarioSelect()+btn(T('Scenario controls','परिदृश्य नियंत्रण'),'sliders-horizontal','command','solid')+'</div>')+'</div><div class="tgm-column">'+panel(T('Mission geography','मिशन भूगोल'),T('Real geographic context · separate computed mission plan','वास्तविक भूगोल · अलग गणना की गई मिशन योजना'),timelineMap(),status('Not live','amber'))+panel(T('Rescue intelligence','बचाव बुद्धिमत्ता'),'Deterministic accessibility assessment','<div id="tgmMissionDetail" class="tgm-mission-detail">'+(m?missionDetail(m):'<p>No model missions.</p>')+'</div>')+'</div><div class="tgm-column">'+panel(T('Resource teams','संसाधन टीमें'),T('Planned final assignments · not tracked locations','अंतिम नियोजित आवंटन · वास्तविक स्थान नहीं'),'<div class="tgm-team-list">'+teams.map(x=>'<div><div class="tgm-team-icon">'+i('users')+'</div><div><b>'+E(x.id)+'</b><p>'+E(byId(x.nodeId)?.label||x.nodeId)+'</p></div>'+status(x.status||'model',x.status==='available'?'blue':'amber')+'</div>').join('')+'</div>')+panel('SignalZero','Synthetic communication network',signalContent())+'</div></div></div>';
}
function missionDetail(m){return '<div class="tgm-mission-focus"><div><span class="tgm-kicker">MODEL REQUEST · '+E(m.id)+'</span><h3>'+E(byId(m.nodeId)?.label||m.nodeId)+'</h3><p>Priority based on illustrative hazard and vulnerability inputs. Suggested assignment requires human review.</p></div>'+status(m.status||'review pending','amber')+'</div><div class="tgm-detail-metrics">'+metricRow('Suggested team',m.assignedTeam||'Unassigned','')+metricRow('Estimated time',n(m.etaMinutes)+' min','model ETA')+metricRow('Priority score',E(m.priority),'model value')+'</div>'+btn(S.reviewed.has(m.id)?'Reviewed locally':'Mark reviewed locally','clipboard-check','review',S.reviewed.has(m.id)?'':'solid')+'<small class="tgm-muted">This only marks the model recommendation reviewed in this page. No team is contacted.</small>'}
function mount(){
 const host=(q('tgScienceHost')||q('modeWorkspace'));if(!host||!S.mode)return;
 destroyMap(); if(S.cleanupCinema){try{S.cleanupCinema()}catch(e){}S.cleanupCinema=null;}
 host.innerHTML=S.mode==='rescue'?rescue():command();
 host.dataset.theme=S.mode==='command'&&S.opt.theme==='dark'?'dark':'light'; host.dataset.tgmMode=S.mode;
 lucideIcons();
 if(q('tgmMap'))makeMap();
 if(q('tgmSignalGraph'))drawSignal();
 setupInputs();
 S.opt.onMount?.();window.TG60?.mountLab(host,S.data,S.mode);
}
function lucideIcons(){try{window.lucide?.createIcons()}catch(e){}}
function setupInputs(){
 const sliders=[['tgmRain','rainfall',v=>Number(v).toFixed(1)+'×'],['tgmDelay','delay',v=>v+' min'],['tgmCapacity','shelterScale',v=>Math.round(v*100)+'%'],['tgmOutage','outage',v=>Math.round(v*100)+'%']];
 sliders.forEach(([id,key,fmt])=>{let el=q(id);if(el)el.addEventListener('input',()=>{S.params[key]=+el.value;q(id+'Val').textContent=fmt(+el.value)})});
 const select=q('tgmScenario');if(select)select.addEventListener('change',()=>{S.params.scenarioId=select.value;S.camera=null;S.modelView={x:0,y:0,w:800,h:450};S.frame=0;S.reviewed.clear();S.selectedMission=null;run();mount()});
 const bridge=q('tgmBridge');if(bridge)bridge.addEventListener('change',()=>{S.params.bridgeClosed=bridge.checked});
 const scrub=q('tgmScrub');if(scrub)scrub.addEventListener('input',()=>{stop();S.frame=+scrub.value;updateFrame()});
}
function stop(){if(S.play!==null){clearInterval(S.play);S.play=null}const b=(q('tgScienceHost')||q('modeWorkspace'))?.querySelector('[data-do="play"]');if(b){b.innerHTML=i('play');b.setAttribute('aria-label','Play timeline');lucideIcons()}}
function start(){if(S.play!==null){stop();return}if(S.frame>=S.data.timeline.length-1)S.frame=0;const b=(q('tgScienceHost')||q('modeWorkspace'))?.querySelector('[data-do="play"]');if(b){b.innerHTML=i('pause');b.setAttribute('aria-label','Pause timeline');lucideIcons()}updateFrame();S.play=setInterval(()=>{if(S.frame>=S.data.timeline.length-1){stop();return}S.frame++;updateFrame()},700)}
function updateFrame(){let f=frame(); if(q('tgmScrub'))q('tgmScrub').value=S.frame;if(q('tgmMapMinute'))q('tgmMapMinute').textContent='T+ '+n(f.minute)+' min';if(q('tgmTimelineLabel'))q('tgmTimelineLabel').textContent='T+ '+n(f.minute)+' min';[['tgmFrameEvacuated',f.evacuated],['tgmFrameExposure',f.exposed],['tgmFrameClosed',f.closedEdges?.length],['tgmSignalDelivered',f.deliveries],['tgmSignalAck',f.acknowledged],['tgmSignalLinks',f.availableLinks]].forEach(([id,v])=>{if(q(id))q(id).textContent=n(v)});drawMap();if(q('tgmSignalGraph'))drawSignal();if(q('tgmSignalEvents'))q('tgmSignalEvents').innerHTML=(S.data.signal?.events||[]).filter(e=>e.minute<=f.minute).slice(-4).reverse().map(e=>'<div><span class="tgm-event-dot"></span><time>T+'+n(e.minute)+'</time><span>'+E(e.type)+' '+E(e.messageId||'')+'</span></div>').join('')}
function destroyMap(){if(S.map){try{S.map.remove()}catch(e){}S.map=null;S.layers=null;S.tile=null}}
function makeMap(){
 const el=q('tgmMap');if(!el)return;const model=S.mapKind==='schematic'||!window.L;
 if(model){el.parentElement.classList.add('is-model');drawModel();return}
 try{
  el.parentElement.classList.remove('is-model');
  S.map=L.map(el,{zoomControl:true,preferCanvas:true,scrollWheelZoom:true,touchZoom:true,dragging:true,zoomSnap:.5,wheelPxPerZoomLevel:80,minZoom:4,maxZoom:19,attributionControl:true}).setView(S.camera?.center||sc().center||[19.076,72.8777],S.camera?.zoom||13);
  let err=0,loaded=0;S.tile=L.tileLayer(S.mapKind==='sat'?'/map/sat/{z}/{x}/{y}.jpg':'/map/street/{z}/{x}/{y}.png',{maxNativeZoom:S.mapKind==='sat'?14:17,maxZoom:19,attribution:S.mapKind==='sat'?'EOX Sentinel-2 cloudless imagery':'© OpenStreetMap contributors / EOX'}).addTo(S.map);
  S.tile.on('tileload',()=>loaded++).on('tileerror',()=>{if(++err>=7&&loaded===0&&S.map){destroyMap();S.mapKind='schematic';refreshLayer();if(q('tgmMapDetail'))q('tgmMapDetail').querySelector('small').textContent=T('Basemap unavailable · model only','मानचित्र अनुपलब्ध · केवल मॉडल')}});
  S.layers=L.layerGroup().addTo(S.map);const pts=S.data.nodes.filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)).map(x=>[x.lat,x.lon]);
  if(pts.length){const bounds=L.latLngBounds(pts);if(!S.camera)S.map.fitBounds(bounds.pad(.27),{maxZoom:14,animate:false});L.rectangle(bounds,{color:'#1479b5',weight:2,dashArray:'8 7',fillColor:'#32a8dd',fillOpacity:.065,interactive:false}).addTo(S.layers);L.marker(bounds.getCenter(),{icon:L.divIcon({className:'tg-study-icon',html:'<div class="tg-study-label">'+i('map-pin')+'<b>'+E(T('Study area','अध्ययन क्षेत्र'))+'</b><small>'+E(T('Illustrative extent','काल्पनिक सीमा'))+'</small></div>',iconSize:[150,62],iconAnchor:[75,31]}),interactive:false,keyboard:false}).addTo(S.layers);lucideIcons()}
  S.map.on('moveend zoomend',()=>{if(!S.map)return;const c=S.map.getCenter();S.camera={center:[c.lat,c.lng],zoom:S.map.getZoom()};if(q('tgmZoomReadout'))q('tgmZoomReadout').textContent='Zoom '+S.camera.zoom.toFixed(1)+(S.mapKind==='sat'&&S.camera.zoom>14?' · enlarged imagery':'')});if(q('tgmZoomReadout'))q('tgmZoomReadout').textContent='Zoom '+S.map.getZoom().toFixed(1);requestAnimationFrame(()=>S.map?.invalidateSize())
 }catch{destroyMap();S.mapKind='schematic';refreshLayer()}
}
function refreshLayer(){
 const host=(q('tgScienceHost')||q('modeWorkspace'));if(!host)return;destroyMap();if(q('tgmMap'))q('tgmMap').innerHTML='';
 host.querySelectorAll('[data-layer]').forEach(x=>x.classList.toggle('selected',x.dataset.layer===S.mapKind));
 if(q('tgmMapLegend'))q('tgmMapLegend').innerHTML=mapLegend();
 if(q('tgmMapDetail'))q('tgmMapDetail').innerHTML='<b>'+E(sc().name)+'</b><small>'+E(mapCaption())+'</small>';
 if(q('tgmMissionBrief'))q('tgmMissionBrief').innerHTML=missionBrief();makeMap();lucideIcons();
}
function selectMission(id){
 const host=(q('tgScienceHost')||q('modeWorkspace'));if(!host)return;S.selectedMission=id;
 host.querySelectorAll('[data-mission]').forEach(x=>x.classList.toggle('selected',x.dataset.mission===id));
 const m=S.data.rescue?.missions?.find(x=>x.id===id);
 if(q('tgmMissionDetail')&&m)q('tgmMissionDetail').innerHTML=missionDetail(m);
 if(q('tgmMissionBrief'))q('tgmMissionBrief').innerHTML=missionBrief();drawMap();lucideIcons();
}
function drawMap(){
 // The geographic context never displays synthetic streets, vehicles or addresses.
 if(!q('tgmMap'))return;if(S.mapKind==='schematic'||!S.map)drawModel();
}
function modelZoom(factor,ax=.5,ay=.5){
 const v=S.modelView,w=Math.max(220,Math.min(800,v.w*factor)),h=w*450/800;v.x=Math.max(0,Math.min(800-w,v.x+(v.w-w)*ax));v.y=Math.max(0,Math.min(450-h,v.y+(v.h-h)*ay));v.w=w;v.h=h;applyModelView()
}
function applyModelView(){const el=q('tgmMap')?.querySelector('.tgm-modelsvg'),v=S.modelView;if(el)el.setAttribute('viewBox',[v.x,v.y,v.w,v.h].join(' '));if(q('tgmZoomReadout'))q('tgmZoomReadout').textContent=Math.round(800/v.w*100)+'%'}
function wireModelView(el){
 const svg=el.querySelector('.tgm-modelsvg');if(!svg)return;applyModelView();
 svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect();modelZoom(e.deltaY<0?.82:1.22,Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)))},{passive:false});
 let drag=null;
 svg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-model-mission]'))return;drag={x:e.clientX,y:e.clientY,vx:S.modelView.x,vy:S.modelView.y};svg.setPointerCapture(e.pointerId)});
 svg.addEventListener('pointermove',e=>{if(!drag)return;const r=svg.getBoundingClientRect(),v=S.modelView;v.x=Math.max(0,Math.min(800-v.w,drag.vx-(e.clientX-drag.x)*v.w/Math.max(1,r.width)));v.y=Math.max(0,Math.min(450-v.h,drag.vy-(e.clientY-drag.y)*v.h/Math.max(1,r.height)));applyModelView()});
 svg.addEventListener('pointerup',()=>drag=null);svg.addEventListener('pointercancel',()=>drag=null);
}
function drawModel(){
 const el=q('tgmMap');if(!el)return;const f=frame(),closed=new Set(f.closedEdges||[]),flooded=new Set(f.floodedEdges||[]);
 const mapPt=a=>[24+7.52*(a.x??50),43+4.04*(a.y??50)];
 const m=S.data.rescue?.missions?.find(m=>m.id===S.selectedMission);
 const chosen=new Set(S.mode==='rescue'?(m?.segments||[]).map(s=>s.edgeId):[]);
 const shapes={
  shelter:'<path d="M-11 1 0-8 11 1V12H3V5h-6v7h-8Z" fill="none" stroke="white" stroke-width="2.6" stroke-linejoin="round"/>',
  population:'<path d="M-11 11V-7H2v18M2-2h9v13M-7-3h3M-7 2h3M-7 7h3M6 3h2M6 7h2" fill="none" stroke="white" stroke-width="2.2" stroke-linejoin="round"/>',
  team:'<path d="M-12-5h13v14H-12Zm13 3h6l5 6v5H1M-8 9v2m16-2v2M-7-2v7m-3-3h6" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
 };
 let svg='<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid meet" class="tgm-modelsvg" role="group" aria-label="Interactive synthetic mission and shelter plan"><defs><linearGradient id="tgPlanBg" x2="0" y2="1"><stop stop-color="#edf7fc"/><stop offset="1" stop-color="#daeaf4"/></linearGradient><radialGradient id="tgPlanWater"><stop stop-color="#1687cf" stop-opacity=".36"/><stop offset="1" stop-color="#47a9e3" stop-opacity=".025"/></radialGradient><filter id="tgPlanShadow" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#214f6d" flood-opacity=".18"/></filter></defs><rect width="800" height="450" fill="url(#tgPlanBg)"/>';
 // Hazards are scenario intensities, not geographic flood polygons.
 for(const a of S.data.nodes){const d=f.depths?.[a.id]||0,c=mapPt(a);if(d>.025)svg+='<ellipse cx="'+c[0]+'" cy="'+c[1]+'" rx="'+(27+Math.min(70,48*d))+'" ry="'+(25+Math.min(48,35*d))+'" fill="url(#tgPlanWater)"/>'}
 for(const e of S.data.edges){const a=byId(e.from),b=byId(e.to);if(!a||!b)continue;const x=mapPt(a),y=mapPt(b),path='M'+x.join(' ')+'L'+y.join(' '),shut=closed.has(e.id),wet=flooded.has(e.id),color=shut?'#cb4641':wet?'#dc9b31':'#aabcca';
  svg+='<path d="'+path+'" stroke="#fff" stroke-width="11" stroke-linecap="round" fill="none" opacity=".9"/><path d="'+path+'" stroke="'+color+'" stroke-width="'+(shut||wet?5:3)+'" stroke-linecap="round" fill="none" '+(shut?'stroke-dasharray="7 6"':'')+'/>';
  if(chosen.has(e.id))svg+='<path d="'+path+'" stroke="#175ec9" stroke-width="7" stroke-linecap="round" fill="none" stroke-dasharray="11 7" opacity=".92"/>';
  if(shut){const mx=(x[0]+y[0])/2,my=(x[1]+y[1])/2;svg+='<path d="M'+(mx-6)+' '+(my-6)+'l12 12m0-12-12 12" stroke="#a72f2d" stroke-width="3.5" stroke-linecap="round"/>'}
 }
 // One visible semantic card per mission, shelter or original team base; junctions are ordinary road intersections.
 for(const a of S.data.nodes){if(!shapes[a.type])continue;const c=mapPt(a),mission=S.data.rescue?.missions?.find(m=>m.nodeId===a.id),sel=S.mode==='rescue'&&m?.nodeId===a.id;
  const name=a.type==='team'?(a.label.replace('Team base ','Base T')):a.label,detail=a.type==='shelter'?n(a.capacity)+' capacity':a.type==='population'?n(a.population)+' residents':T('Model team','मॉडल दल'),color=a.type==='shelter'?'#167d85':a.type==='team'?'#245fc2':sel?'#c47413':'#4b759d';
  const attributes=mission&&S.mode==='rescue'?' data-model-mission="'+E(mission.id)+'" tabindex="0" role="button" aria-label="'+E(name)+'"':'';
  svg+='<g transform="translate('+c[0]+' '+c[1]+')" class="tg-model-node '+(sel?'selected':'')+'"'+attributes+'><rect x="-47" y="-28" width="94" height="56" rx="10" fill="'+(sel?'#fff6e6':'#fff')+'" stroke="'+(sel?'#d78f2a':'#c3d9e7')+'" stroke-width="'+(sel?3:1.2)+'" filter="url(#tgPlanShadow)"/><g transform="translate(0 -12)"><rect x="-16" y="-12" width="32" height="25" rx="7" fill="'+color+'"/>'+shapes[a.type]+'</g><text y="11" text-anchor="middle" font-size="13" font-weight="740" fill="#173d55">'+E(name)+'</text><text y="23" text-anchor="middle" font-size="10.2" font-weight="600" fill="#527386">'+E(detail)+'</text><title>'+E(name)+' · '+n(f.depths?.[a.id],2)+' m model depth</title></g>';
 }
 // Timeline shows people represented by groups as aggregate rectangular badges, never arbitrary dots.
 const groups=new Map();for(const v of(f.vehicles||[])){const key=[v.from,v.to].sort().join('|');const old=groups.get(key)||{...v,people:0};old.people+=v.people||0;groups.set(key,old)}
 for(const v of groups.values()){const a=byId(v.from),b=byId(v.to);if(!a||!b)continue;const x=mapPt(a),y=mapPt(b),p=.5,cx=x[0]+(y[0]-x[0])*p,cy=x[1]+(y[1]-x[1])*p;svg+='<g transform="translate('+cx+' '+cy+')"><rect x="-13" y="-8" width="26" height="16" rx="5" fill="#176cb0" stroke="white" stroke-width="1.7"/><text y="3.4" fill="white" text-anchor="middle" font-size="9" font-weight="700">'+n(v.people)+'</text><title>'+n(v.people)+' model residents in transit</title></g>'}
 el.innerHTML=svg+'</svg>';wireModelView(el);
 el.querySelectorAll('[data-model-mission]').forEach(node=>{node.addEventListener('click',()=>selectMission(node.dataset.modelMission));node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectMission(node.dataset.modelMission)}})});
}
function drawSignal(){
 const el=q('tgmSignalGraph');if(!el)return;const s=S.data.signal||{},records=s.records||[],minute=frame().minute;
 const nodeName=id=>byId(id)?.label||T('Relay','रिले');
 const rows=records.map(r=>{
  const started=minute>=r.created,delivered=r.deliveredAt!=null&&r.deliveredAt<=minute,ack=r.acknowledgedAt!=null&&r.acknowledgedAt<=minute,expired=started&&!delivered&&minute>=r.created+r.ttl;
  const events=(s.events||[]).filter(e=>e.messageId===r.id&&e.minute<=minute),transfers=events.filter(e=>e.type==='relay').length;
  const current=ack?T('Acknowledged','पुष्टि मिली'):delivered?T('Delivered','पहुँचा'):expired?T('Expired','समाप्त'):started?(transfers?T('Relaying','रिले जारी'):T('Queued','कतार में')):T('Not created','अभी नहीं');
  return '<div class="tg-radio-row"><div class="tg-radio-title"><span>'+i('message-square')+'<b>'+E(nodeName(r.origin))+'</b><small>'+E(r.id)+'</small></span>'+status(current,ack||delivered?'blue':expired?'red':'amber')+'</div><div class="tg-radio-flow"><div class="'+(started?'done':'')+'">'+i('smartphone')+'<small>'+T('Created','बना')+'</small></div><span class="'+(transfers||delivered?'done':'')+'"></span><div class="'+(transfers||delivered?'done':'')+'">'+i('radio-tower')+'<small>'+T('Relay','रिले')+'</small></div><span class="'+(delivered?'done':'')+'"></span><div class="'+(delivered?'done':'')+'">'+i('shield-check')+'<small>'+T('Received','प्राप्त')+'</small></div></div><small class="tg-radio-detail">'+E(T('Model receiver: ','मॉडल प्राप्तकर्ता: ')+nodeName(r.destination))+(started?' · '+n(transfers)+' '+T('relay transfers','रिले हस्तांतरण'):'')+'</small></div>'
 }).join('');
 el.innerHTML='<div class="tg-radio-heading"><b>'+E(T('SOS delivery tracker','SOS संदेश स्थिति'))+'</b><small>'+E(T('Selected simulation time','चयनित सिमुलेशन समय'))+'</small></div>'+rows;lucideIcons()
}
function onClick(e){
 const host=(q('tgScienceHost')||q('modeWorkspace'));if(!host||!host.contains(e.target))return;
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.mission){selectMission(b.dataset.mission);return}
 if(b.dataset.layer){S.mapKind=b.dataset.layer;refreshLayer();return}
 const action=b.dataset.do;if(!action)return;
 if(action==='mapreset'){if(S.mapKind==='schematic'){S.modelView={x:0,y:0,w:800,h:450};applyModelView()}else{S.camera=null;refreshLayer()}return}
 if(action==='modelplus'){modelZoom(.8);return}if(action==='modelminus'){modelZoom(1.25);return}
 if(action==='viewplan'){S.mapKind='schematic';refreshLayer();return}
 if(action==='play'){start();return}if(action==='rewind'){stop();S.frame=0;updateFrame();return}
 if(action==='rerun'){stop();S.frame=0;S.reviewed.clear();S.selectedMission=null;run();mount();return}
 if(action==='reset'){stop();S.params={scenarioId:S.params.scenarioId,rainfall:1,delay:0,bridgeClosed:false,shelterScale:1,outage:.25};S.frame=0;S.reviewed.clear();run();mount();return}
 if(action==='benchmark'){b.disabled=true;b.textContent='Calculating…';setTimeout(()=>{S.benchmark=ACEI.benchmark();if(q('tgmBenchmark'))q('tgmBenchmark').innerHTML=benchmarkContent();lucideIcons()},30);return}
 if(action==='exportbench'){downloadJSON('terraguard-model-benchmark.json',{disclaimer:'Synthetic scenario benchmarks, not validated operational forecasts',results:S.benchmark});return}
 if(action==='export'){downloadJSON('terraguard-model-scenario.json',{disclaimer:'Synthetic scenario, not validated operational forecast',...S.data});return}
 if(action==='theme'){S.opt.theme=S.opt.theme==='dark'?'light':'dark';host.dataset.theme=S.opt.theme;return}
 if(action==='review'){S.reviewed.add(S.selectedMission);const m=S.data.rescue?.missions?.find(x=>x.id===S.selectedMission);if(m&&q('tgmMissionDetail'))q('tgmMissionDetail').innerHTML=missionDetail(m);let el=host.querySelector('[data-mission="'+CSS.escape(S.selectedMission)+'"]');if(el)el.outerHTML=missionCard(m);lucideIcons();return}

 if(['home','citizen','rescue','command'].includes(action)){stop();S.opt.onNavigate?.(action);return}
}
function destroy(){stop();destroyMap();if(S.cleanupCinema){try{S.cleanupCinema()}catch(e){}S.cleanupCinema=null}S.mode=null;}
window.TGModes={render(mode,options={}){if(!['rescue','command'].includes(mode))return;const host=(q('tgScienceHost')||q('modeWorkspace'));if(!host)return;stop();destroyMap();S.mode=mode;S.opt={...S.opt,...options};if(!window.ACEI?.run){host.innerHTML='<div class="tgm-notice">Scenario engine is not available. Use Citizen Safety for real mapped routes.</div>';return}if(!S.data)run();if(!host.dataset.tgmBound){host.addEventListener('click',onClick);host.dataset.tgmBound='true'}mount()},currentScenario(){return {...(S.data?.params||S.params)}},destroy};
})();
