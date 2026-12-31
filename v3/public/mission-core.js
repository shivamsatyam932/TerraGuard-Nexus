// Training-only synthetic incident planning. No real incident, people or team availability.
export const SCENARIOS=Object.freeze({
 chapra:{label:"Chapra, India",origin:[25.7792,84.7342],destination:[25.7860,84.7357],zone:[25.7821,84.7342],radiusM:300,hazard:"flood",people:12,urgency:5,message:"Twelve people are on a fictional school roof. Rising water has blocked the southern road."},
 patna:{label:"Patna, India",origin:[25.5995,85.1139],destination:[25.6082268,85.1235373],zone:[25.6034,85.1197],radiusM:250,hazard:"road blockage",people:7,urgency:4,message:"Seven residents at a fictional community centre need transport. The usual road is blocked."},
 rotterdam:{label:"Rotterdam, Netherlands",origin:[51.9225,4.4792],destination:[51.9261,4.492],zone:[51.923,4.485],radiusM:250,hazard:"flood",people:19,urgency:4,message:"Nineteen fictional residents need coordinated assistance near a canal-side building."},
 tokyo:{label:"Tokyo, Japan",origin:[35.6762,139.6503],destination:[35.685,139.668],zone:[35.681,139.658],radiusM:300,hazard:"shelter shortage",people:28,urgency:3,message:"A fictional shelter is at capacity. Twenty-eight people require alternative placement."}
});
export const TEAMS=[{id:"River-1",capacity:8,specialty:"water rescue"},{id:"Rapid-2",capacity:12,specialty:"transport"},{id:"Support-3",capacity:6,specialty:"support"}];
export const HAZARDS=["flood","road blockage","shelter shortage","medical assistance","power outage","unknown"];
const clone=x=>JSON.parse(JSON.stringify(x));
export function scenario(id){const s=SCENARIOS[id];if(!s)throw Error("Unknown training scenario.");return clone({...s,id,mode:"fictional training scenario",source:"TerraGuard published demo fixtures",destinationNotice:"Illustrative coordinate, not a verified shelter."})}
export function plan({scenarioId,people,urgency,hazard}){
 const s=scenario(scenarioId);
 if(!Number.isInteger(people)||people<1||people>500||!Number.isInteger(urgency)||urgency<1||urgency>5||!HAZARDS.includes(hazard))throw Error("Invalid training inputs.");
 const ranked=clone(TEAMS).sort((a,b)=>hazard==="flood"?(b.specialty==="water rescue")-(a.specialty==="water rescue")||b.capacity-a.capacity:b.capacity-a.capacity);
 let remaining=people;const assigned=[];
 for(const t of ranked){if(remaining<=0)break;const seats=Math.min(t.capacity,remaining);assigned.push({...t,plannedPeople:seats});remaining-=seats}
 return {scenarioId,city:s.label,hazard,people,urgency,priority:urgency>=4?"high":urgency>=3?"medium":"routine",assigned,unallocatedPeople:remaining,totalCapacity:ranked.reduce((a,t)=>a+t.capacity,0),status:"draft — human approval required",basis:"Deterministic allocation using model capacity; water-rescue specialist first for flood; no real team confirmation.",checks:["Confirm original message and fictional location","Verify access, destination and capacity with a human","Do not dispatch through this prototype"],limitations:"Unverified training assumptions; no safety certification or medical triage."};
}
export function routeLink(a,b){
 for(const p of [a,b])if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>90||Math.abs(p[1])>180)throw Error("Invalid coordinates.");
 const u=new URL("https://www.google.com/maps/dir/");u.searchParams.set("api","1");u.searchParams.set("origin",a.join(","));u.searchParams.set("destination",b.join(","));u.searchParams.set("travelmode","driving");return u.href;
}
export function newExercise(scenarioId){return {scenarioId,status:"idle",revision:0,report:null,plan:null,review:null,events:[]}}
export function transition(state,action,payload={}){
 const s=clone(state),now=new Date().toISOString();
 const log=(role,text)=>s.events.push({role,text,at:now});
 if(action==="report"){
  if(s.status!=="idle")throw Error("Reset before new report.");
  if(typeof payload.message!=="string"||!payload.message.trim()||payload.message.length>600)throw Error("Fictional message (1–600 characters) required.");
  const inputs={scenarioId:s.scenarioId,people:payload.people,urgency:payload.urgency,hazard:payload.hazard};plan(inputs);
  s.report={...inputs,message:payload.message.trim()};s.status="reported";log("Citizen",s.report.message);
 }else if(action==="plan"){
  if(!["reported","planned"].includes(s.status))throw Error("Report first; approved missions cannot be edited.");
  const inputs={scenarioId:s.scenarioId,people:payload.people,urgency:payload.urgency,hazard:payload.hazard};
  if(!s.report||["people","urgency","hazard"].some(k=>inputs[k]!==s.report[k]))throw Error("Draft must use the human-confirmed report fields.");
  s.plan=plan(inputs);s.review=null;s.status="planned";log("Planning tool","Drafted capacity allocation: "+s.plan.assigned.map(t=>t.id+" ("+t.plannedPeople+")").join(", ")+". Unallocated: "+s.plan.unallocatedPeople+".");
 }else if(action==="review"){
  if(s.status!=="planned"||typeof payload.note!=="string"||!payload.note.trim()||payload.note.length>900)throw Error("Draft plan and a review note required.");
  s.review={note:payload.note.trim(),source:"AI-proposed review · unverified",at:now};log("Agent proposal",s.review.note);
 }else if(action==="approve"){
  if(s.status!=="planned")throw Error("Draft a plan first.");
  s.status="approved";log("Command officer","Approved fictional exercise plan after reviewing assumptions.");
 }else if(action==="accept"){
  if(s.status!=="approved")throw Error("Command approval required.");
  s.status="accepted";log("Rescue coordinator","Accepted fictional assignment.");
 }else if(action==="enroute"){
  if(s.status!=="accepted")throw Error("Accept first.");
  s.status="enroute";log("Rescue coordinator","Training team marked en route; no real movement tracked.");
 }else if(action==="finish"){
  if(s.status!=="enroute")throw Error("En-route status required.");
  if(s.plan.unallocatedPeople>0)throw Error("Unallocated fictional people remain. Reset and revise scenario assumptions.");
  s.status="resolved";log("Rescue coordinator","Exercise completed. No actual rescue was performed.");
 }else if(action==="message"){
  if(s.status==="idle")throw Error("Report first.");
  if(!["Citizen","Command officer","Rescue coordinator"].includes(payload.role)||typeof payload.message!=="string"||!payload.message.trim()||payload.message.length>600)throw Error("Invalid fictional update.");
  if(s.events.length>=60)throw Error("Exercise transcript is full.");log(payload.role,payload.message.trim());
 }else throw Error("Unknown transition.");
 s.revision++;return s;
}
