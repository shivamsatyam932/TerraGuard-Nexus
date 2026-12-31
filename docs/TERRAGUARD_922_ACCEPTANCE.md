# TerraGuard Nexus 9.2.2 — credential-independent acceptance

**Scope:** actual fixes, direct website-action fixtures, existing regression suite, official file validators against local built Worker. Not full Stage 1 conformance or genuine model-driven acceptance. No external account sign-in, key access, paid service, or real emergency calls.

## Repairs
- Route tool retains a clickable Google Maps handoff on provider failure, with explicit no-route/no-safety-assessment status; no invented geometry or successful route comparison.
- Environmental, alert, facility, route and incident tools reject stale results when consent, role or selected location changes during retrieval.
- Human approval of incompatible or over-capacity fictional teams is blocked. Existing reviewed drafts can be returned to new status for reassignment; declining an approved exercise releases the team's reservation. Unknown assistance remains a human-reviewed exercise, not a claim of suitability.
- Added documented checker discovery attributes to the actual existing key/save/input/send controls, and accessible relationships to the existing launch/settings buttons. No hidden fake chatbot or fake checker response.
- Replaced obsolete Nebius live smoke script with an explicitly opted-in shared OpenRouter free-gateway check. It cannot initiate login or ask for credentials; it exits BLOCKED if the gateway is unconfigured.

## Independent results
Run `npm test` for complete regression suite. `tests/final922.test.mjs` executes all 25 individually, using real local mission state, SQLite integration and clearly named dependency/DOM adapter fixtures. Every direct action passed; the test also rejects extra schema arguments. No actual live model accepted yet. Existing 9.2.1 browser observations are retained in [the earlier record](TERRAGUARD_921_ACCEPTANCE.md).

Official file validation: [raw report against local built Worker](TERRAGUARD_922_LOCAL_FILE_CHECK.json). 22/22 file checks passed; aggregate FAIL is expected because the page check was not run. This is not a public Stage 1 pass. Unmodified official CLI failed before network access: Node `os.networkInterfaces()`, `ERR_SYSTEM_ERROR: uv_interface_addresses returned Unknown system error 1`. No checker changes made.

## Remaining authorization and testing
Shared gateway requires the owner to provision `TG_PUBLIC_OPENROUTER_KEY` as a **native Sites production secret**. A personal browser connection via **TerraGuard AI → Connect free AI** is separate and does not automatically authorize other visitors. No secrets should be pasted into chat or public files. If there is no native secret entry interface, use the personal authorization for a manual live check and report keyless public inference as blocked rather than claiming public AI is connected. Free quota and model availability are provider dependent.

When the shared gateway reports configured, `npm run test:live-ai -- --live` performs two genuine shared free-model requests and one executable read-only local action (not full browser action acceptance). Test all 25 with real model selection, the three roles, independent peer, complete AI-assisted rescue and benchmark only after genuine inference is available. Record request, model, tool receipt, result, permissions, latency and failures.

For the official checker, see https://github.com/cognizant-ai-labs/agentic-web/tree/main/conformance . Install Node.js 22+ and current Chrome/Chromium, obtain the official repository, and from its root run:
```
node conformance/check_site.mjs https://terraguard-nexus-judge-sandbox-2027.sandyelm16384.chatgpt.site/ --scripted-only
```
The official documentation says Windows is untested. If the environment supports it, rerun without `--scripted-only` after authorized inference; follow official key instructions, never share keys. Scripted-only is not for judging. Keep all operations fictional.

Presentation and submission intentionally deferred. Release cannot be declared unconditionally complete before real model access, independent judge AI, full live action/delegation acceptance and conformance.
