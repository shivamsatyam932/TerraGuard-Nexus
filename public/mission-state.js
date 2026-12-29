import {scenario,newExercise,transition,plan,routeLink} from "./mission-core.js";
let state=newExercise("chapra");
export const readExercise=()=>JSON.parse(JSON.stringify(state));
export function selectExercise(id){scenario(id);state=newExercise(id);notify();return readExercise()}
function notify(){if(typeof window!=="undefined")window.dispatchEvent(new Event("tg-exercise-change"))}
export function act(action,payload){state=transition(state,action,payload);notify();return readExercise()}
export function draft(args){return plan(args)}
export function maps(id){const s=scenario(id);return {url:routeLink(s.origin,s.destination),origin:s.origin,destination:s.destination,source:"Google Maps URL handoff",warning:"The destination is illustrative; Google Maps recomputes route and does not account for hypothetical hazard or verified closures."}}
