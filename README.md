# TerraGuard Nexus 9.3.1

An India-focused, globally adaptable disaster intelligence and coordination research prototype for the Cognizant Open Agentic Web Challenge.

**[Open the public competition website](https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site/)**

TerraGuard is a training and research tool, not an emergency authority, safety guarantee, warning service or real rescue dispatch platform.

## What it does
- Citizen Safety: consent-based location, weather and AQI, Protect Me assessment, mapped hospitals and shelters, real road alternatives, Google Maps handoff, emergency dialer controls and voice-enabled AI.
- Operations Center: role-scoped Command and Rescue workflows for fictional incidents, human review, mission assignment, updates and resolution.
- Agentic website: one primary coordination agent with optional specialist delegation, 25 registered actions, and visible tool execution receipts.
- Scientific planning: deterministic evacuation scenarios, constrained allocation and modeled exposure. Modelled evidence does not verify actual road closures or safety.

## Run locally
Use Git and Node.js 22.13 or later (Node 22 LTS recommended). No npm dependencies are required for the core local development server.

```sh
npm run build
npm run dev
```

Open http://127.0.0.1:4173/. The development server stores fictional training data in a local SQLite database. Do not use real patient, contact, incident or dispatch information.

## AI configuration
The shared inference gateway reads the server-only environment variable `TG_PUBLIC_OPENROUTER_KEY`. It uses `openrouter/free` with bounded retries and quota protection. For a local run, configure a separately authorized free key through your shell or secret manager; never commit a key or share it in the browser. The local app fails closed without a key, and can use its non-inference evidence tools. Public shared inference is subject to the provider and application allowance. Visitors can use optional personal authorization when appropriate.

## Architecture
- `v3/public/`: browser UI, agent runtime, role-scoped actions and responsive assets.
- [Agent discovery manifest](v3/public/agent-manifest.json) and [agent network](v3/public/terraguard.network.json).
- `v3/public/site-actions.js`, `v3/public/workspace-actions82.js`: public website actions and audited workspace execution.
- `v3/worker.mjs`, `v3/environment.mjs`, `v3/agentic-route-server.mjs`: evidence and routing APIs.
- `v3/public-ai.mjs`: shared free-model gateway and quota protections.
- `v3/operations.mjs`, `drizzle/`: training coordination and persistence.
- `v3/build.mjs`: packages browser assets into the deployed worker.
- `tests/`: deterministic regression tests; `vendor/agentic-web/`: upstream runtime checker and license.

## Verify
```sh
npm test
```

The 9.3.1 acceptance run passed 211/211 regression tests, including direct execution of all 25 registered actions. Local official file checks passed 22/22; the complete official checker was blocked by the execution environment. These are not proof of live model inference or full competition conformance. Public AI inference was temporarily blocked by the daily allowance during the release check; live human-approved AI rescue progression remains to be verified.

For the official checker, clone the [official agentic-web repository](https://github.com/cognizant-ai-labs/agentic-web) and follow its conformance instructions. With Node and Chrome installed, run from that repository:

```sh
node conformance/check_site.mjs https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site/ --json
```

Without a checker key, the optional real-model exchange is skipped. See [9.3.1 acceptance notes](docs/TERRAGUARD_931_ACCEPTANCE.md).

## Release provenance
The tag `v9.3.1` identifies the exact deployed source commit `d5d4cfbf479728d93a9d84caa7684000033cda23` (Sites version 23). This repository's publication documentation is a separate commit; it does not alter the published application or its credentials. The original development history is retained.

## Data and attribution
OpenStreetMap contributors, OSRM, FOSSGIS routing, Open-Meteo, Nominatim, EOX, MapLibre, Leaflet and Lucide are used subject to their respective terms and license notices. Upstream agentic-web license is in `vendor/agentic-web/LICENSE`. Weather scenes are illustrations, not live imagery. Actual third-party data availability, medical facility access and safe passage cannot be guaranteed.

No license for the original application is being granted by this README; existing third-party licenses remain in their source directories.
