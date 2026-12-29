import {scenario} from "./mission-core.js";
import {selectExercise,readExercise,act,maps} from "./mission-state.js";
import {boot} from "./runtime/index.js";
const q=id=>document.getElementById(id);
const stage=["idle","reported","planned","approved","accepted","enroute","resolved"];
const names=["Ready","Reported","Drafted","Approved","Accepted","En route","Resolved"];
const label={idle:"Ready to start",reported:"Request received",planned:"Draft awaits review",approved:"Command approved",accepted:"Team accepted",enroute:"Training team en route",resolved:"Exercise complete"};
function select(){const s=scenario(q("scenario").value);selectExercise(s.id);q("message").value=s.message;q("people").value=s.people;q("urgency").value=s.urgency;q("hazard").value=s.hazard;render()}
function safe(fn){try{q("notice").textContent="";fn();render()}catch(e){q("notice").textContent=e.message}}
function value(){return {message:q("message").value,people:Number(q("people").value),urgency:Number(q("urgency").value),hazard:q("hazard").value}}
function el(t,text,cls){const e=document.createElement(t);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function render(){
 const s=readExercise(),idx=stage.indexOf(s.status);q("heroStatus").textContent=label[s.status];q("heroSummary").textContent=s.report?s.report.people+" model people · "+s.report.hazard+" · "+scenario(s.scenarioId).label:"No incident has been submitted.";q("progress").style.width=idx/6*100+"%";
 q("steps").replaceChildren(...names.map((n,i)=>el("span",n,i===idx?"current":i<idx?"done":"")));
 q("reportPreview").textContent=s.report?"Citizen wrote: "+s.report.message:"Waiting for a fictional citizen message.";q("report").disabled=s.status!=="idle";for(const id of ["message","people","urgency","hazard"])q(id).disabled=s.status!=="idle";q("scenario").disabled=s.status!=="idle";
 for(const [id,yes] of Object.entries({draft:["reported","planned"].includes(s.status),approve:s.status==="planned",accept:s.status==="approved",enroute:s.status==="accepted",finish:s.status==="enroute",send:s.status!=="idle"}))q(id).disabled=!yes;
 const out=q("allocation");out.replaceChildren();if(s.plan){const p=s.plan,metrics=el("div",undefined,"metrics");for(const [name,n,cls] of [["People planned",p.people-p.unallocatedPeople,""],["Model capacity",p.totalCapacity,""],["Unallocated",p.unallocatedPeople,p.unallocatedPeople?"alert":""]]){const div=el("div",undefined,"metric "+cls);div.append(el("strong",n),el("small",name));metrics.append(div)}out.append(metrics);const teams=el("div",undefined,"teams");for(const t of p.assigned){const row=el("div",undefined,"team");row.append(el("b",t.id),el("span",t.specialty+" · "+t.plannedPeople+"/"+t.capacity));teams.append(row)}out.append(teams,el("p",p.basis,"hint"),el("p",p.checks.join(" · "),"hint"))}
 const map=maps(s.scenarioId);q("maps").href=map.url;q("coordinates").textContent="From "+map.origin.join(", ")+" to "+map.destination.join(", ");
 const logs=q("events");logs.replaceChildren();if(!s.events.length)logs.append(el("p","The first message will appear here.","hint"));for(const evt of s.events){const d=el("div",undefined,"event");d.append(el("b",evt.role),el("time",new Date(evt.at).toLocaleTimeString()),el("p",evt.text));logs.append(d)}
}
q("scenario").onchange=select;q("reset").onclick=()=>safe(select);
q("report").onclick=()=>safe(()=>act("report",value()));q("draft").onclick=()=>safe(()=>act("plan",readExercise().report));
for(const id of ["approve","accept","enroute","finish"])q(id).onclick=()=>safe(()=>act(id));
q("peerQuery").onclick=async()=>{const s=readExercise();if(!s.report){q("peerResult").textContent="Submit a fictional report first.";return}if(!confirm("Send the fictional scenario ID and model people count to the separate TerraGuard Resource Network? No original message is sent."))return;q("peerQuery").disabled=true;q("peerResult").textContent="Querying independent public website…";try{const id=s.scenarioId,people=s.report.people,url=new URL("https://terraguard-resource-network-2027.sandyelm16384.chatgpt.site/api/capacity");url.searchParams.set("scenario",id);url.searchParams.set("people",people);const r=await fetch(url,{credentials:"omit",signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error("HTTP "+r.status);const data=await r.json();if(data.scenarioId!==id||data.people!==people||!Number.isInteger(data.totalModelBeds)||!Number.isInteger(data.unallocatedPeople))throw Error("Unexpected peer response");if(readExercise().scenarioId!==id||readExercise().report?.people!==people)throw Error("Exercise changed — query again");q("peerResult").textContent=data.totalModelBeds+" model beds · "+data.unallocatedPeople+" unallocated · direct HTTPS response (not LLM inference). "+data.warning;}catch(e){q("peerResult").textContent="Peer unavailable: "+e.message+" · no data assumed."}finally{q("peerQuery").disabled=false}};
q("send").onclick=()=>safe(()=>{act("message",{role:q("role").value,message:q("update").value});q("update").value=""});
window.addEventListener("tg-exercise-change",render);select();
try{await boot("#agent-app",{originUrl:location.origin,sandboxWorkerUrl:new URL("/runtime/sandbox-worker.js",location.href).href})}catch(e){const r=q("runtimeStatus")||el("p");r.textContent="Agent runtime unavailable: "+e.message+" · manual training is still available.";q("agent-app").replaceChildren(r)}
