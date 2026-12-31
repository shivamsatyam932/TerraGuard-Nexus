// Private, expiring synthetic exercise connection. Never include invitation codes in agent tool results.
let connection=null,consent=false,proposal=null,epoch=0;
const notify=()=>{if(typeof window!=="undefined")window.dispatchEvent(new Event("tg-shared-change"))};
async function post(path,code,body={}){
 const r=await fetch("/api/ops/"+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...body,code}),signal:AbortSignal.timeout(12000),credentials:"same-origin"});const data=await r.json().catch(()=>({error:"Shared training service unavailable"}));if(!r.ok)throw Error(data.error||"Shared training service unavailable");return data;
}
export async function sharedAvailable(){try{const r=await fetch("/api/ops/status",{credentials:"same-origin",signal:AbortSignal.timeout(5000)});return r.ok&&(await r.json()).available===true}catch{return false}}
export function getSavedInvitation(role){try{const codes=JSON.parse(sessionStorage.getItem("tg-ops-codes")||"{}");return typeof codes[role]==="string"?codes[role]:""}catch{return ""}}
export async function connectShared(code){const ticket=++epoch;connection=null;consent=false;proposal=null;notify();if(typeof code!=="string"||!/^[0-9a-f-]{36}\.[0-9a-f]{48}$/.test(code.trim()))throw Error("Enter a valid private role invitation.");
 const data=await post("snapshot",code.trim());if(epoch!==ticket)throw Error("Connection changed.");connection={code:code.trim(),role:data.role,snapshot:data};notify();return sharedView()}
export function disconnectShared(){epoch++;connection=null;consent=false;proposal=null;notify()}
export function sharedConsent(allow){epoch++;consent=allow===true&&!!connection;if(!consent)proposal=null;notify()}
export function sharedView(){if(!connection)return {connected:false,consent:false,proposal:null};const s=connection.snapshot;return {connected:true,role:connection.role,consent,incidents:s.incidents,asOf:s.asOf,proposal:proposal?{...proposal}:null}}
export async function refreshShared(){if(!connection)throw Error("Connect a private training room first.");const ticket=epoch,c=connection.code,data=await post("snapshot",c);if(epoch!==ticket||connection?.code!==c)throw Error("Connection changed.");connection.snapshot=data;if(proposal&&!data.incidents.some(i=>i.id===proposal.id&&i.version===proposal.version&&i.state!=="resolved"))proposal=null;notify();return sharedView()}
export async function readSharedForAgent(){if(!connection||!consent)return {ok:false,reason:"Connect a private fictional training exercise and explicitly enable AI access in the main website first."};
 try{await refreshShared();if(!connection||!consent)return {ok:false,reason:"Consent revoked"};const s=connection.snapshot;return {ok:true,role:s.role,asOf:s.asOf,incidents:s.incidents,messages:s.messages.slice(0,100),notice:"Fictional exercise; do not transfer text or identifiers to other origins or claim actual dispatch."}}catch(e){return {ok:false,reason:e.message}}
}
export async function getSharedRecommendation({incidentId}){if(!connection||!consent||connection.role==="citizen")return {ok:false,reason:"Authorized operations role and AI access required."};try{const c=connection.code,ticket=epoch,r=await post("recommend",c,{id:incidentId});if(ticket!==epoch||!consent)return {ok:false,reason:"Consent or connection changed."};return {ok:true,...r}}catch(e){return {ok:false,reason:e.message}}}
export function draftSharedReview({incidentId,expectedVersion,note}){
 if(!connection||!consent||connection.role==="citizen")return {ok:false,reason:"Authorized operations role and AI access required."};
 const inc=connection.snapshot.incidents.find(i=>i.id===incidentId);
 if(!inc||inc.version!==expectedVersion||inc.state==="resolved"||typeof note!=="string"||!note.trim()||note.length>600)return {ok:false,reason:"Incident changed, resolved or note invalid; read again."};
 proposal={id:inc.id,version:inc.version,note:note.trim(),requestId:crypto.randomUUID()};notify();return {ok:true,notice:"Unverified AI review staged locally; a human must choose Share proposal. No server write or status change."}
}
export function discardSharedReview(){proposal=null;notify()}
export async function publishSharedReview(){if(!connection||!proposal||!consent||connection.role==="citizen")throw Error("No authorized agent proposal.");const p=proposal,c=connection.code,ticket=epoch;const result=await post("agent-proposal",c,{id:p.id,version:p.version,note:p.note,requestId:p.requestId});if(ticket===epoch&&connection?.code===c){proposal=null;notify();await refreshShared().catch(()=>{})}return result}
