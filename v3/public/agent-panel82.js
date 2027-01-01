import {decorateAI} from "./agent-experience91.js";
import {boot} from "./runtime/index.js";
import {OpenRouterConnect} from "./runtime/openrouter-connect.js";
import {OtariConnect} from "./runtime/otari-connect.js";
import {loadTabByokSetup} from "./runtime/byok.js";
const RETURN_KEY="tg82-agent-return";
function pendingAuthorization(){try{return !!(sessionStorage.getItem(OpenRouterConnect.PENDING_ITEM)||sessionStorage.getItem(OtariConnect.PENDING_ITEM))}catch{return false}}
function rememberWorkspace(){const c=window.TG72?.agentContext?.();try{sessionStorage.setItem(RETURN_KEY,JSON.stringify({role:c?.role,page:c?.page}))}catch{}}
function restoreWorkspace(){try{const saved=JSON.parse(sessionStorage.getItem(RETURN_KEY)||"null");sessionStorage.removeItem(RETURN_KEY);if(saved)window.TG82RestoreWorkspace?.(saved.role,saved.page)}catch{}}

const d=document.createElement("section");d.id="tg82AgentPanel";d.className="tg91-assistant";d.hidden=true;d.setAttribute("aria-label","TerraGuard AI");
d.innerHTML=`<header class="tg91-agenthead"><div class="tg91-agentmark"><i data-lucide="sparkles"></i></div><div class="tg91-agenttitle"><h2>TerraGuard AI</h2><p id="tg82AgentRole">Your disaster safety assistant</p></div><span id="tg82ModelStatus" class="tg91-status" role="status">Starting AI…</span><button id="tg82Settings" class="tg91-icon" type="button" aria-label="Advanced AI settings" title="Advanced AI settings" aria-expanded="false"><i data-lucide="settings-2"></i></button><button id="tg82AgentClose" class="tg91-icon" type="button" aria-label="Hide assistant" title="Hide assistant"><i data-lucide="x"></i></button></header>
<div class="tg91-agentbody"><div class="tg82-agent-presets tg91-suggestions" id="tg91Suggestions"></div><div class="tg91-consentline"><label class="tg82-agent-consent"><input type="checkbox" id="tg82AgentConsent"> Allow AI to use my selected location and training records</label><button id="tg91Connect" class="tg91-connect" type="button" hidden>Connect free AI</button></div><div id="tg82AgentApp"><p class="tg91-loading">Starting your assistant…</p></div><div class="tg91-voice"><button id="tg91Mic" type="button" aria-pressed="false"><i data-lucide="mic"></i> Dictate</button><button id="tg82Speak" type="button"><i data-lucide="volume-2"></i> Read aloud</button><button id="tg82Stop" type="button"><i data-lucide="square"></i> Stop</button><span id="tg91VoiceStatus" role="status"></span></div><div id="tg92ToolResult" class="tg92-tool-results" hidden></div><div id="tg82Stage" hidden></div><details id="tg90Activity"><summary class="tg90-trace-header">Agent activity</summary><div class="tg90-agent-nodes" id="tg90Nodes"></div><div id="tg82AgentTrace" aria-live="polite"></div></details></div>`;
document.body.append(d);let runtime=null,loading=null,lastRole=null,adapter=null,waiting=null;
const q=id=>d.querySelector("#"+id)||document.getElementById(id);
const liveNodes={coordination_agent:"Coordinator",citizen_agent:"Citizen",command_agent:"Command",rescue_agent:"Rescue",navigation_agent:"Navigation"};
const liveStatus=new Map(),receipts=[];
function drawActivity(){
 q("tg90Nodes").replaceChildren();
 for(const [key,label] of Object.entries(liveNodes)){
  const n=document.createElement("div");n.className="tg90-agent-node";
  const state=liveStatus.get(key)||"idle";n.dataset.status=state;const b=document.createElement("b"),small=document.createElement("small");b.textContent=label;small.textContent=state==="idle"?"Not run":state==="working"?"Running":state==="failed"?"Failed":"Finished";n.append(b,small);q("tg90Nodes").append(n);
 }
}
drawActivity();
window.TG90AgentActivity=()=>receipts.map(x=>({...x}));

window.TG82Consent=()=>!d.hidden&&d.isConnected&&q("tg82AgentConsent").checked&&(window.TG72?.agentContext?.()?.role||"home")===lastRole;
let pending=null;
window.TG92ShowRoutes=result=>{if(!window.TG82Consent()||!Array.isArray(result?.alternatives)||(!result.alternatives.length&&!result.handoff))return;const el=q("tg92ToolResult");el.replaceChildren();const title=document.createElement("h3");title.textContent=(result.alternatives.length?"Mapped route alternatives · ":"Directions handoff · ")+result.destination;el.append(title);for(const [i,v] of result.alternatives.entries()){const row=document.createElement("div");row.className="tg92-route-row";const n=document.createElement("b");n.textContent="Route "+(i+1);const info=document.createElement("span");info.textContent=v.km.toFixed(1)+" km · "+Math.round(v.minutes)+" min"+(Number.isFinite(v.markedAreaKm)?" · "+v.markedAreaKm.toFixed(1)+" km in marked areas":"");row.append(n,info);el.append(row)}const note=document.createElement("small");note.textContent=[result.hazardCoverage,result.warning].filter(Boolean).join(" ");el.append(note);if(result.handoff){const a=document.createElement("a");a.href=result.handoff;a.target="_blank";a.rel="noopener";a.textContent="Open in Maps (may recalculate)";el.append(a)}el.hidden=false};
window.TG93ShowFacilities=(result,kind)=>{if(!window.TG82Consent()||!Array.isArray(result?.places))return;const el=q("tg92ToolResult");el.replaceChildren();const h=document.createElement("h3");h.textContent=kind==="hospital"?"Nearby mapped hospitals":"Nearby mapped shelters";el.append(h);if(kind==="shelter"){const info=document.createElement("p");info.textContent="Active shelter verification unavailable. Map lookup: "+(result.providerStatus==="retrieved"?result.radiusKm+" km searched": "unavailable or busy")+". Confirm with authorities.";el.append(info)}if(!result.places.length){const n=document.createElement("p");n.textContent="No mapped facilities returned.";el.append(n)}for(const p of result.places.slice(0,5)){if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon))continue;const row=document.createElement("div");row.className="tg92-route-row";const n=document.createElement("b");n.textContent=p.name;const info=document.createElement("span");info.textContent=Number.isFinite(p.distanceKm)?p.distanceKm+" km straight-line":"";const button=document.createElement("button");button.type="button";button.textContent=kind==="shelter"?"View map · unverified":"Compare routes";button.onclick=()=>kind==="shelter"?window.open("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.lat+","+p.lon),"_blank","noopener,noreferrer"):window.TG82Open({question:"Compare mapped routes to "+p.name+" at "+p.lat+", "+p.lon+" using only available hazard evidence."});row.append(n,info,button);el.append(row)}if(kind==="shelter"){for(const p of (result.potentialPlaces||[]).slice(0,5)){const row=document.createElement("p");row.textContent=p.name+" · potential refuge only (not a confirmed shelter)";el.append(row)}for(const p of (result.authorities||[])){const a=document.createElement("a");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=p.name;el.append(a)}}const note=document.createElement("small");note.textContent=result.warning||"Availability and opening status not verified.";el.append(note);el.hidden=false};
function clearStage(){pending=null;q("tg92ToolResult").hidden=true;q("tg92ToolResult").replaceChildren();q("tg82Stage").hidden=true;q("tg82Stage").replaceChildren()}
window.TG82Stage=payload=>{if(!window.TG82Consent())return {ok:false,reason:"Consent revoked."};pending={...payload,requestId:crypto.randomUUID()};const box=q("tg82Stage");box.hidden=false;box.replaceChildren();const title=document.createElement("strong"),body=document.createElement("p"),share=document.createElement("button"),cancel=document.createElement("button");title.textContent="AI proposal · human review required";body.textContent=payload.note;share.textContent="Share proposal with practice room";cancel.textContent="Discard";share.onclick=async()=>{if(!pending||!window.TG82Consent())return;const selected=pending;share.disabled=true;const result=await window.TGOps59.agentPublish(selected);if(pending!==selected)return;if(result.ok){clearStage();q("tg82AgentTrace").prepend(document.createTextNode("Proposal shared by human approval. No mission status changed."))}else{body.textContent=selected.note+" — "+result.reason;share.disabled=false}};cancel.onclick=clearStage;box.append(title,body,share,cancel);return {ok:true,notice:"Staged for human review. No message sent and no mission changed."}};
q("tg82AgentConsent").addEventListener("change",()=>{if(!window.TG82Consent())clearStage()});
function hide(){d.hidden=true;q("tg82AgentConsent").checked=false;clearStage();adapter?.disposeVoice();window.TGVoice72?.stop()}
q("tg82AgentClose").onclick=hide;
function syncStatus(){adapter?.render()}
function showSettings(){adapter?.openSettings();q("tg82Settings").setAttribute("aria-expanded","true")}
q("tg82Settings").onclick=async()=>{await start();showSettings()};
d.addEventListener("click",e=>{if(e.target.closest("#ns-connect-openrouter,#ns-connect-otari,#ns-connect-otari-eu"))rememberWorkspace()},true);

async function start(){
 if(runtime)return runtime;
 if(loading)return loading;
 q("tg82AgentApp").textContent="Starting agent runtime…";
 loading=boot("#tg82AgentApp",{originUrl:location.origin,sandboxWorkerUrl:new URL("/runtime/sandbox-worker.js",location.href).href}).then(r=>{
  runtime=r;adapter=decorateAI(q("tg82AgentApp"),r,{status:q("tg82ModelStatus"),connect:q("tg91Connect"),advanced:q("tg82Settings"),mic:q("tg91Mic"),speak:q("tg82Speak"),stop:q("tg82Stop"),voiceStatus:q("tg91VoiceStatus"),language:()=>window.TG72?.agentContext?.()?.language||"en"});syncStatus();
  r.trace.addEventListener("event",({detail:e})=>{
   if(!["agent","tool","remote_fetch","remote_call"].includes(e.kind)||!["start","end"].includes(e.phase))return;
   const state=e.phase==="start"?"working":e.status==="error"?"failed":"finished";
   const name=String(e.tool||e.agent||e.kind).slice(0,100);
   if(e.kind==="agent"&&liveNodes[e.agent])liveStatus.set(e.agent,state);
   const saved={name,kind:e.kind,status:state,at:Number(e.wall)||Date.now()};receipts.unshift(saved);if(receipts.length>30)receipts.pop();drawActivity();
   const row=document.createElement("div");row.textContent=new Date(saved.at).toLocaleTimeString()+" · "+name.replaceAll("_"," ")+" · "+state;q("tg82AgentTrace").prepend(row);while(q("tg82AgentTrace").children.length>10)q("tg82AgentTrace").lastChild.remove();
  });return r;
 }).catch(e=>{const app=q("tg82AgentApp");app.replaceChildren();const box=document.createElement("div");box.className="tg90-retry";const msg=document.createElement("strong"),detail=document.createElement("span"),retry=document.createElement("button");msg.textContent="AI could not start";detail.textContent=/401|403/.test(e.message)?"Sign in to this site and reopen AI. Private access is required.":String(e.message).slice(0,220);retry.textContent="Retry connection";retry.className="nx-btn primary";retry.onclick=async()=>{await start()};box.append(msg,detail,retry);app.append(box);return null}).finally(()=>{loading=null});
 return loading;
}
const suggestions={
 home:[["What can TerraGuard do?","What can you do in this website?"]],
 citizen:[["Local risks","Check my local disaster alerts, weather and air quality using available website tools. Reply in my current website language."],["Find a hospital","Find nearby mapped hospitals using my consented location. Explain availability limitations."],["Plan a route","Help me compare mapped routes using my consented location; never guarantee safety."],["Request help","Read my editable fictional rescue request and help me prepare it for my review. Do not submit."]],
 command:[["Review requests","Read authorized incident queue, summarize urgency, locations and uncertainty. Do not modify records."],["Compare teams","Compare available training rescue teams and recommend options for human review."],["Find incident","Read current authorized incidents and focus the appropriate map location when I explicitly identify one."]],
 rescue:[["My missions","Read my authorized assigned fictional missions and summarize status."],["Plan equipment","Review the authorized mission and suggest equipment and uncertainty for human review."],["Route options","Compare mapped training route alternatives and note limitations."]]
};
function renderRole(role){const host=q("tg91Suggestions");host.replaceChildren();const labels={home:"Your disaster safety assistant",citizen:"Citizen assistant",command:"Command assistant",rescue:"Rescue assistant"};q("tg82AgentRole").textContent=labels[role]||labels.home;for(const [label,question] of suggestions[role]||suggestions.home){const button=document.createElement("button");button.type="button";button.textContent=label;button.onclick=()=>window.TG82Open({question});host.append(button)}}
function place(body){const weather=body?.querySelector(":scope > .tg72-citizen-grid");const actions=body?.querySelector(":scope > .tg72-actions");if(weather)weather.after(d);else if(actions)actions.after(d);else if(body)body.prepend(d);else document.getElementById("nxWelcome")?.prepend(d);d.hidden=false;window.lucide?.createIcons()}
function prepareRole(role){if(lastRole===role)return true;if(lastRole){q("tg82AgentConsent").checked=false;clearStage();adapter?.disposeVoice();if(d.querySelector(".ns-inputbar[data-turn-active=true]"))return false;d.querySelector("#ns-newchat")?.click()}lastRole=role;liveStatus.clear();receipts.length=0;q("tg82AgentTrace").replaceChildren();drawActivity();renderRole(role);return true}
window.TG91Mount=(body,page)=>{const c=window.TG72?.agentContext?.(),role=c?.role||"home";const visible=["overview","dashboard","assistant","intelligence"].includes(page);
 if(!visible){hide();document.body.append(d);return}
 if(!prepareRole(role)){hide();document.body.append(d);clearTimeout(waiting);waiting=setTimeout(()=>{if(window.TG72?.page===page)window.TG91Mount(document.getElementById("tg72Body"),page)},500);return}
 place(body);start();
};
window.TG82Open=async({settings=false,question=""}={})=>{
 const c=window.TG72?.agentContext?.(),role=c?.role||"home";
 if(!prepareRole(role)){hide();clearTimeout(waiting);waiting=setTimeout(()=>window.TG82Open({settings,question}),500);return}
 if(document.getElementById("nxDialog")?.open)document.getElementById("nxDialog").close();
 place(document.getElementById("tg72Body")||document.getElementById("nxWelcome"));
 const r=await start();if(!r)return;syncStatus();if(settings)showSettings();
 const input=d.querySelector("#ns-input");if(question&&input){input.value=question;input.dispatchEvent(new Event("input",{bubbles:true}))}
 d.scrollIntoView({block:"start",behavior:"smooth"});if(!settings)input?.focus({preventScroll:true});
};
const button=q("nxConnect");if(button){button.className="nx-btn tg82-agent-launch";button.innerHTML='<i data-lucide="brain-circuit"></i><span>TerraGuard AI</span>';button.onclick=()=>window.TG82Open();button.setAttribute("aria-label","TerraGuard AI");button.setAttribute("aria-controls",d.id);button.title="Open TerraGuard AI"}window.lucide?.createIcons();
if(pendingAuthorization()){restoreWorkspace();window.TG82Open({settings:true})}else if(document.getElementById("tg72Body"))window.TG91Mount(document.getElementById("tg72Body"),window.TG72?.page);
