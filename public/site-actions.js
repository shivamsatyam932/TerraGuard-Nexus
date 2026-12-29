import {scenario,SCENARIOS,HAZARDS} from "./mission-core.js";
import {readExercise,act,draft,maps} from "./mission-state.js";
const id={type:"string",enum:Object.keys(SCENARIOS)};
const fields={scenarioId:id,people:{type:"integer",minimum:1,maximum:500},urgency:{type:"integer",minimum:1,maximum:5},hazard:{type:"string",enum:HAZARDS}};
const schema=(p,req=Object.keys(p))=>({type:"object",properties:p,required:req,additionalProperties:false});
export function registerActions(actions){
 actions.register({name:"read_scenarios",description:"Read all available fictional incident fixtures and model inputs. No actual disaster data.",effect:"read",inputSchema:schema({}),execute:()=>Object.keys(SCENARIOS).map(scenario)});
 actions.register({name:"read_exercise",description:"Read the visitor's current fictional exercise, original message, status, inputs and transcript. Never pass raw messages to another origin.",effect:"read",inputSchema:schema({}),execute:readExercise});
 actions.register({name:"compute_allocation",description:"Compute draft capacity and team allocation using explicit hypothetical inputs; read-only. Returns unallocated people and human checks.",effect:"read",inputSchema:schema(fields),execute:draft});
 actions.register({name:"draft_exercise_plan",description:"Only on explicit request after reading the currently submitted fictional exercise. Write a proposed plan for this exercise, not approval or dispatch. Use current revision and verified scenario id.",effect:"write",inputSchema:schema({...fields,expectedRevision:{type:"integer",minimum:0}}),execute:a=>{const s=readExercise();if(s.revision!==a.expectedRevision||s.scenarioId!==a.scenarioId)return {ok:false,reason:"State changed or scenario mismatch; read again."};try{return {ok:true,state:act("plan",a)}}catch(e){return {ok:false,reason:e.message}}}});
 actions.register({name:"map_handoff",description:"Return a real Google Maps directions link between illustrative scenario coordinates. Not a safe evacuation route or closure-aware navigation.",effect:"read",inputSchema:schema({scenarioId:id}),execute:({scenarioId})=>maps(scenarioId)});
}
