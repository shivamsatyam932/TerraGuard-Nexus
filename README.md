# TerraGuard Nexus 9.2.1 — India-first disaster intelligence research
A three-workspace research application for geographic evidence, collective evacuation experiments, rescue planning and communication resilience. **Not an emergency service.** Do not rely on this prototype for real evacuation decisions.

## Current competition edition (9.2.1)
The current application has Citizen Safety and a unified Operations Center with Command and Rescue roles. The public deployment uses the identical application and isolated practice data. The official browser runtime discovers the agent manifest, resolved network and 25 registered site actions. Live model calls require authorized inference: shared free OpenRouter requires the server-only TG_PUBLIC_OPENROUTER_KEY secret; otherwise visitors authorize OpenRouter. See [acceptance and limitations](docs/TERRAGUARD_921_ACCEPTANCE.md). Historical v5 architecture details below are retained as context, not current acceptance evidence.

## Start
Install Node.js 22+, extract the package, and double-click START_TERRAGUARD.cmd on Windows, or run `npm run build && npm run dev`. Open http://127.0.0.1:4173/. No npm dependencies are needed. Run `npm test` to rebuild and execute the scientific and API test suite.

## Workspaces
- **Citizen:** Optional no-login name/profile, English/Hindi home and citizen actions, persistent-in-session chat history with immediate Protect Me results, local report drafts/check-in, opt-in GPS or explicit search, Protect Me evidence, assistant, voice recognition/synthesis when supported, confirmed-destination driving route alternatives, mapped hospitals/shelters, emergency dialer (112), trusted contact and manually shared location, locally saved evidence. No official incident or road closure verification. Missing data never implies no risk.
- **Rescue:** Interactive, clearly synthetic mission queue, capacity-aware team suggestions, exposure timeline and communications; human review. No actual responder assignments, vehicle tracking or dispatch.
- **Command:** ACEI scenario engine, time-dependent network allocation, capacity and departure constraints, rainfall/bridge/outage counterfactuals, benchmark comparisons, export, SignalZero simulated metrics. Three illustrative city contexts, not calibrated disaster forecasts.
- **Training workflow:** Citizen creates an explicitly synthetic incident; Rescue reviews it; Command approves the training plan. Shared only in this browser. No actual incident transmission, real dispatch, cross-device coordination or permission infrastructure. Cinematic media retained for the later presentation; no guided-demo navigation in the main application.
- **India Atlas:** Preserved original real geographic layers, 3D building extrusion where mapped, satellite, terrain, weather and route comparison across the India map extent. City shortcuts are navigation aids, not coverage boundaries. Real mapped footprints can be missing; estimated building heights and historical satellite imagery are disclosed. The provider's accuracy, currency, boundaries and coverage are not guaranteed.

## AI and evidence
Open the AI connection dialog; enter your own Token Factory API key only into the password field (page-session memory, never local storage) or configure the host secret `NEBIUS_API_KEY` and `NEBIUS_MODEL`. Verify through the live /v1/models endpoint; choose a provider model that supports function calling. All three workspaces expose the assistant. The model requests the location-evidence tool (or explicit no-location result), may request the actual selected ACEI scenario and mapped hospital/shelter tools and optionally a Tavily official-source search (server secret `TAVILY_API_KEY`, explicit user selection). A bounded tool loop executes selected tools and displays its trace. No key means a deterministic, intent-aware evidence assistant, not simulated AI or arbitrary natural-language understanding. English/Hindi are the current evidence and citizen UI languages; additional Indian languages are selectable as inference/voice preferences, but no live inference, translation accuracy or speech support is verified in those languages. Model response is withheld if the required location-evidence tool is not executed. **Authenticated live inference was not tested because no credentials were supplied.** API calls can incur account charges. Search results are candidates, not authenticated operational alerts. No server secrets are included.

## SignalZero direct local exchange
Citizen → Offline → SignalZero local peer exchange. Experimental WebRTC data channel, using no signaling server, STUN, or TURN. Keep both devices on the same reachable LAN with the app loaded in a secure context. A creates offer; manually exchange token to B; B accepts it and copies generated answer back to A; A accepts answer. Send test text and see peer receipt ACK. Device discovery, routing across multiple relays, radio protocols, Bluetooth and background delivery are **not implemented**; the Command workspace models store-and-forward separately. Message receipt is not rescue acknowledgment. Network isolation/firewalls/unsupported WebRTC can prevent linking. Never use for actual emergencies without independent validated communication.

## Science
See [ACEI methodology and benchmark](docs/ACEI.md). All comparative metrics derive from executable deterministic scenarios. Mumbai default: 460/460 in each method, exposure 110 person-min for shortest/static, zero for ACEI, slight mean time increase. In a stress case, ACEI completes fewer evacuations than shortest path while reducing modeled exposure. No calibrated hydraulic model or field validation. Do not advertise world-first, operational safety or comparative real-world superiority based on these experiments.

## Data and licensing
- OpenStreetMap contributors / OpenFreeMap vector tiles: https://openfreemap.org/ ; https://www.openstreetmap.org/copyright
- EOX Sentinel-2 cloudless 2016 and OSM map tiles: https://s2maps.eu/
- MapLibre GL JS, Leaflet, Lucide: license notices alongside assets.
- AWS Terrain Tiles: https://registry.opendata.aws/terrain-tiles/
- Open-Meteo weather, elevation, GloFAS discharge: https://open-meteo.com/en/docs ; https://open-meteo.com/en/docs/elevation-api ; https://open-meteo.com/en/docs/flood-api
- Nominatim: https://nominatim.org/ (explicit search; cached). The public OSRM test service (https://project-osrm.org/) is best-effort and not suited for production emergency service.
- Official NDMA alerts and preparedness: https://sachet.ndma.gov.in/ ; 112 emergency response: https://112.gov.in/
- Nebius Token Factory: https://api.tokenfactory.nebius.com/v1
- Original rendered cinematic graphics: [inventory](docs/CINEMATIC_ASSETS.md). AI-generated four-panel artwork is thematic illustration, not incident imagery or actual aerial data.

## Architecture
`v3/public` browser app; `v3/worker.mjs` evidence, routing and bounded inference; `v3/build.mjs` single Worker build; `v3/dev-server.mjs` Node adapter; `tests` executable fixtures and synthetic scientific comparisons; `docs` methodology, asset reproduction and source data. Version history inherited from original atlas.

## Verification
See [version 5.0 test record](docs/V5_ACCEPTANCE.md).

## Release limitations
This is a research release: institutional validation, verified live warning feeds, calibrated historical hazard modeling, actual shelter status, real-world offline relay validation, full Indian-language coverage, public repository and public judging sandbox, authenticated Nebius/Tavily test and final competition video remain necessary. Do not expose server credentials or publish the prototype as production emergency infrastructure.

## Version 5.1
Voice input now offers browser speech and an explicit, in-browser Whisper transcription model download, including a spoken sample test and editable transcript. Source-aware evidence fallback distinguishes unavailable and partial model data. See [reliability and test notes](docs/RELIABILITY_5.1.md).

## Version 5.2
Open the fully extracted folder and run START_TERRAGUARD.cmd. The launcher starts a fresh local URL on port 4182 or the next available port, then opens the browser when the server listens. The Citizen interface has bundled styles and release-specific assets to reduce mixed versions. The regular site has only Citizen, Rescue and Command. For AI, connect a real Nebius key through the app, choose the tool-capable model, and explicitly test live inference (may consume credits). See [5.2 validation](docs/RELIABILITY_5.2.md).

### 5.7 reliability upgrade
See [RELIABILITY_5.7.md](docs/RELIABILITY_5.7.md) for the adaptive location monitor, speech implementation, verified test scope, caveats, and secure Nebius setup. Actual GPS accuracy and speech recognition remain physical-device acceptance tasks.

See [Navigation 5.8](docs/NAVIGATION_5.8.md) for Google Maps handoff and API setup.

### 5.9 — connected operational exercise checkpoint
See [Part 1 release notes and validation](docs/PHASE1_5.9.md). Start in **Command → Connected incident operations → Create shared exercise**; private invitations let separate browser sessions join the Citizen and Rescue roles. Report, review, approve and resolve fictional city-centre incidents, then inspect the shared map and audit log. Real emergency dispatch remains unavailable. Node 22.13+ is required by the local SQLite adapter.

## 6.0 Phase 2

See [Phase 2 release verification](docs/PHASE2_6.0.md) for role-specific AI testing, design and functional changes, current benchmark results and known limitations. Earlier benchmark figures in historical release documents are not the 6.0 benchmark. Run `npm test` and `node scripts/benchmark60.mjs`. The public judge sandbox is a synthetic, separate experience, not a substitute for live Nebius model testing.
