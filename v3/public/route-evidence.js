import {scenario} from "./mission-core.js";
let archivePromise;
async function readArchive(id){
 archivePromise ||= fetch("/agentic-route-archive.json").then(r=>{if(!r.ok)throw Error("Archive unavailable");return r.json()}).catch(e=>{archivePromise=null;throw e});
 const a=await archivePromise;return Object.hasOwn(a,id)?a[id]:null;
}
export async function getRouteEvidence(id,refresh=false){
 scenario(id);
 if(!refresh){try{const archive=await readArchive(id);if(archive)return archive}catch{}}
 try{const response=await fetch("/api/agentic/routes?scenario="+encodeURIComponent(id),{signal:AbortSignal.timeout(14000),credentials:"same-origin"});if(!response.ok)throw Error("HTTP "+response.status);const result=await response.json();if(result.scenarioId===id&&Array.isArray(result.routes)&&result.routes.length)return result;}
 catch{}
 try{const archive=await readArchive(id);if(archive)return {...archive,liveUnavailable:refresh===true}}catch{}
 const s=scenario(id);return {scenarioId:id,origin:s.origin,destination:s.destination,zone:s.zone,radiusM:s.radiusM,routes:[],roads:[],mode:"unavailable",source:"Mapped routing unavailable",warning:"No route geometry returned. Do not assume a route exists or is safe."};
}
export function routeSummary(result){
 return {scenarioId:result.scenarioId,source:result.source,mode:result.mode,retrievedAt:result.retrievedAt||null,liveUnavailable:!!result.liveUnavailable,zoneRadiusM:result.radiusM,routes:result.routes.map(({label,distanceM,exposureM,durationSeconds})=>({label,distanceM,exposureM,...(Number.isFinite(durationSeconds)?{durationSeconds}:{})})),warning:result.warning};
}
