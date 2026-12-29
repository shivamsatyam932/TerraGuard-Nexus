import {scenario,newExercise,transition,plan,routeLink,HAZARDS} from "./mission-core.js";
let state=newExercise("chapra"),draftVersion=0,formDraft=makeDraft("chapra"),proposal=null,agentConsent=false;
const clone=x=>JSON.parse(JSON.stringify(x));
function makeDraft(id){const s=scenario(id);return {scenarioId:id,message:s.message,people:s.people,urgency:s.urgency,hazard:s.hazard}}
export const readExercise=()=>clone(state);
export function selectExercise(id){scenario(id);state={...newExercise(id),revision:state.revision+1};formDraft=makeDraft(id);proposal=null;draftVersion++;agentConsent=false;notify();return readExercise()}
function notify(){if(typeof window!=="undefined")window.dispatchEvent(new Event("tg-exercise-change"))}
export function act(action,payload){state=transition(state,action,payload);if(action==="report"){proposal=null;draftVersion++}notify();return readExercise()}
export function draft(args){return plan(args)}
export function maps(id){const s=scenario(id);return {url:routeLink(s.origin,s.destination),origin:s.origin,destination:s.destination,source:"Google Maps URL handoff",warning:"The destination is illustrative; Google Maps recomputes route and does not account for hypothetical hazard or verified closures."}}
export function getFormDraft(){return clone({...formDraft,version:draftVersion,proposal,agentConsent})}
export function updateFormDraft(value){if(state.status!=="idle")throw Error("Report already submitted.");formDraft={...formDraft,...value};draftVersion++;proposal=null;notify();return getFormDraft()}
export function setAgentConsent(allowed){agentConsent=allowed===true;if(!agentConsent)proposal=null;draftVersion++;notify()}
export function readAgentForm(){if(!agentConsent)return {ok:false,reason:"The visitor has not enabled fictional message sharing with the configured AI model. Use the consent checkbox first."};return {ok:true,...getFormDraft(),status:state.status}}
export function readAgentExercise(){const s=readExercise();if(!agentConsent){if(s.report)delete s.report.message;s.events=[];if(s.review)s.review={source:s.review.source,note:"Hidden because model message access is disabled."};s.messageAccess="Disabled by visitor; structured fictional inputs only."}return s}
export function proposeFormFields({expectedVersion,people,urgency,hazard,explanation}){
 if(!agentConsent||state.status!=="idle"||expectedVersion!==draftVersion)return {ok:false,reason:"Consent, draft status or revision changed; read again."};
 if(!Number.isInteger(people)||people<1||people>500||!Number.isInteger(urgency)||urgency<1||urgency>5||!HAZARDS.includes(hazard)||typeof explanation!=="string"||!explanation.trim()||explanation.length>400)return {ok:false,reason:"Invalid proposed report fields."};
 proposal={people,urgency,hazard,explanation:explanation.trim(),version:draftVersion};notify();return {ok:true,proposal:clone(proposal),notice:"Draft suggestion only; visitor must review and apply. Original message unchanged."};
}
export function applyProposal(){if(!proposal||proposal.version!==draftVersion||state.status!=="idle")throw Error("Proposal absent or stale.");const {people,urgency,hazard}=proposal;return updateFormDraft({people,urgency,hazard})}
export function rejectProposal(){proposal=null;draftVersion++;notify()}
export function proposeReview({expectedRevision,note}){const s=readExercise();if(s.revision!==expectedRevision||s.status!=="planned")return {ok:false,reason:"Plan changed or not ready."};try{return {ok:true,state:act("review",{note}),notice:"AI-proposed review; human approval still required."}}catch(e){return {ok:false,reason:e.message}}}
