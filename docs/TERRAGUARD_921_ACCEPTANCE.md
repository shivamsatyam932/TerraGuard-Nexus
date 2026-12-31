# TerraGuard Nexus 9.2.1 — Acceptance evidence (31 December 2026)
Engineering acceptance record, not certification or emergency-service endorsement. VERIFIED means specific evidence observed; PARTIAL means implementation or limited testing; BLOCKED means prerequisite unavailable.

## Official requirements
Review: https://cognizant-agenticweb.devpost.com/rules ; https://github.com/cognizant-ai-labs/agentic-web ; https://github.com/cognizant-ai-labs/agentic-web/blob/main/conformance/README.md . Stage 1 is pass/fail. Stage 2 evaluates technology, design, impact and originality equally. The official rules allow optional visitor LLM/key configuration; Otari is optional. Owner's stricter keyless judge-AI gate remains.
| Requirement | Evidence | Status |
|---|---|---|
| Working public HTTPS site | Existing public competition deployment; identical source target | PARTIAL until post-deployment smoke |
| Public manifest, links, resolved network, runtime | agentic70 validation, runtime modules, CORS; manifest inventory 25 actions | VERIFIED fixture; public smoke pending |
| Agent UI / dynamic interaction | Official browser runtime, direct role UI, 25 registered functions | PARTIAL; real model acceptance blocked |
| Cross-agent / grounded capability | Network specialist/tool references; resource peer metadata | PARTIAL; genuine delegation unverified |
| Visitor key configuration | OpenRouter OAuth / BYOK; free model; no secrets read | PARTIAL; independent live test blocked |
| Public keyless inference | Both Sites had zero runtime entries, revision 0; gateway fails closed | BLOCKED |
| Safety, permission, consent, isolation | Cross-role/origin rejections; human approval | VERIFIED fixtures; live cases partial |
| Official checker | Unmodified script fails before checking: ERR_SYSTEM_ERROR, uv_interface_addresses: Unknown system error 1 at os.networkInterfaces / AddressGuard, even --help | BLOCKED |
| Originality, third-party licenses | Development history; asset inventory, runtime license and attribution retained. Public source/license and rights need owner confirmation | PARTIAL |
| English description, screenshots, public YouTube demo under 2 min | Later presentation/submission phase, intentionally deferred | BLOCKED by phase boundary |
| Free judging access through judging period | Same UI; free BYOK subject to provider limits and auth; shared gateway not configured | PARTIAL |

## 25-action live acceptance matrix
Inventory directly from site-actions.js and workspace-actions82.js. Requests are intended acceptance inputs, not transcripts. L = registered / manifest validation; D = targeted direct function or related fixture. Every live model result BLOCKED, no authorized independent model. Direct and fixture tests are NOT real model calls.
| Action | Test request / expected result | Evidence | Live |
|---|---|---|---|
| read_scenarios | List fictional scenarios | L | BLOCKED |
| read_report_draft | Read editable exercise report, without submitting | L | BLOCKED |
| propose_report_fields | Extract reported people, injuries and unknowns; stage only | L | BLOCKED |
| read_exercise | Read current exercise and revision | L | BLOCKED |
| compute_allocation | Calculate capacity-constrained allocation | L/D engine fixture | BLOCKED |
| draft_exercise_plan | Draft plan at current revision | L/D workflow fixture | BLOCKED |
| propose_command_review | Stage review against current plan | L | BLOCKED |
| compare_routes | Compare fictional mapped routes with limitations | L | BLOCKED |
| read_shared_incidents | Read authorized room incidents | L/D room API fixture | BLOCKED |
| get_shared_recommendation | Recommend resources for authorized incident | L/D room API fixture | BLOCKED |
| draft_shared_review | Stage review for current incident | L | BLOCKED |
| map_handoff | Prepare Google directions link, not safety guarantee | L | BLOCKED |
| read_website_context | Read role/page; omit unconsented location | L/D agentic82 | BLOCKED |
| open_website_section | Open requested permitted page | L | BLOCKED |
| read_local_environment | Retrieve weather and AQI from confirmed point | L/D environment endpoint fixtures | BLOCKED |
| read_local_alerts | Retrieve warning coverage and uncertainties | L/D provider fixtures | BLOCKED |
| find_local_facilities | Locate mapped nearby hospitals or shelters | L/D facility endpoint fixture | BLOCKED |
| compare_citizen_routes | Geocode destination then compare routes; clarify ambiguity | L/D final92 route fixture | BLOCKED |
| read_workspace_incidents | Read authorized workspace incidents | L/D consent checks | BLOCKED |
| recommend_workspace_team | Recommend compatible team, no dispatch | L/D consent checks | BLOCKED |
| stage_workspace_review | Draft review at exact incident revision | L/D current revision test | BLOCKED |
| read_workspace_draft | Read consented citizen help draft | L/D draft tests | BLOCKED |
| read_workspace_map_filters | Read allowed map filtering options | L/D role tests | BLOCKED |
| filter_workspace_map | Filter display, no incident mutation | L/D role tests | BLOCKED |
| focus_workspace_incident | Focus exact authorized incident | L/D permission tests | BLOCKED |

## Workflow and security
- npm test: 168 passed, 0 failed on main checkout. Manifest matches all 25 registered names. Tests cover location, rainfall, routing, voice assets, authorization, cross-origin rejection, quotas.
- final92.test.mjs: fixture provider called three times with prior outputs, Citizen interpretation -> Command recommendation -> Rescue preparation. Human command approval, rescue accept/enroute/assist/finish, citizen sees resolved, independent room empty; unauthorized Citizen assignment 403. This verifies contract/state machine, NOT real inference or communication. Live multi-agent / multi-step / end-to-end tests BLOCKED.
- Public gateway uses fixed free router, bounded requests, origin checks, persistent limits, no serialized secret, sanitized errors, fails closed when missing secret. Browser-local authorization retained.
- Benchmark manual vs. agent steps and latency BLOCKED: no comparable live agent run; no fabricated results.

## Integration audit
| Integration | Evidence and limit | Status |
|---|---|---|
| GPS and manual pin/search | Owner previously reported GPS and confirm success; regression tests; actual movement/device not independently testable | PARTIAL |
| Geocode/reverse-geocode | Provider fixtures and ambiguity tests; live availability provider-dependent | PARTIAL |
| Open-Meteo / MET Norway / AQI | Parsing and fallbacks; absence remains missing, not zero | PARTIAL |
| USGS / official warnings | Source/negative coverage fixtures; noncoverage not all-clear | PARTIAL |
| Hospitals/shelters | Map-based endpoint fixtures and prior owner report; not live capacity | PARTIAL |
| OSRM | Existing mapped route code and fixture; external endpoint previously unavailable, exact upstream cause unconfirmed. Google handoff can recalculate. FOSSGIS alternative has 1 req/sec and no heavy usage policy, not added indiscriminately | PARTIAL |
| Maps / Protect Me | Existing code and regression tests; no fabricated evidence | PARTIAL |
| Google Maps | Directions URL; prior owner reports working | PARTIAL |
| Shared incidents | D1 room isolation and state-machine tests | VERIFIED fixture; live model blocked |
| OpenRouter | Shared key absent; visitor BYOK exists but no independent live inference | BLOCKED |
| Resource Network | Explicit peer manifest; fictional consented inputs only | PARTIAL; live exchange blocked |
| Voice / English / Hindi | Existing dictation/read-aloud retained; owner reported working; no physical audio quality check | PARTIAL |
| SOS | Device dialer retained; owner reported Phone Link worked. No actual emergency calls in testing. Linked call handler required | PARTIAL |

## Visual verification
Local managed-preview browser at 1363×936: both original atlas tiles visibly complete, card bottoms y=699.7, footer y=759.7, document scroll height equals viewport. Responsive horizontal desktop cards, natural mobile stacking; unchanged artwork, colors and weather scenes. First load no longer auto-opens optional profile dialog; Personalize remains. Exact 1366×768, 1536×864, 1920×1080 and mobile viewport resizing not exposed; not independently measured. Post-deployment smoke pending.

## Release and next action
Main: https://terraguard-nexus-2027.sandyelm16384.chatgpt.site
Public: https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site
Minimum remaining dependency: dedicated OpenRouter free-only credential via native Sites server secret TG_PUBLIC_OPENROUTER_KEY for both deployments, redeploy. Never paste credentials into chat, source or public output. Secure owner secret entry not exposed through the available user-facing UI. Official visitor authorization is a free alternative but does not satisfy owner's keyless access requirement. Run live actions and genuine collaboration using an authorized model within free quota; run unmodified official checker in environment supporting network-interface enumeration and Chrome. Architecture implemented; complete live acceptance and Stage 1 not established.
