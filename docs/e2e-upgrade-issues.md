# Upgrade E2E issue log

## Scope

Deterministic Playwright checks use the loopback OpenAI stub, one worker, and no
subagents. Preserve the PostgreSQL “Support & Research Hub” demo; never delete
all flows or memories.

## Issues

| Issue | Status / resolution |
| --- | --- |
| Playwright Chromium executable was missing. | Resolved in the previous session by installing Chromium/headless shell v1248. |
| Fork shell has no account menu. | Tests now target direct `theme_button` / `settings_button` controls. |
| Theme test assumed the initial theme was light and applied to `html`. | Compare `aria-pressed` and the actual `#body.dark` class before/after toggling, then restore the initial theme. |
| Branding check expected welcome text on a populated database. | The title hook actually contains the project name; check document branding and shell presence instead. Theme rerun passed. |
| A2A component run selector did not exist. | Snapshot shows the node-header `Run component` button, not `button_run_response`. Updated to the accessible button. Four existing A2A tests passed. |
| Component builds no longer hit the assumed `/api/v1/build` endpoint. | A2A output was already built while the response waiter timed out. Assert enabled output inspection and the returned reply instead. |
| `traces-empty-state` renders only in grouped-session mode. | Default table uses `No Data Available`; trace generation, span inspection, download, and clear all ran successfully before the wrong empty-state assertion. |
| MCP name input truncates full UUID names. | Use an eight-character UUID suffix within the input limit. The first run's exact truncated test server was removed successfully (HTTP 200); no other servers removed. |
| Newly added A2A component defaults to External mode. | Orchestrator test must explicitly select Internal before picking its specialist. |
| Reused backend cannot resolve `python` for MCP and runs from the repository root. | Runtime-only fix: restart with the virtualenv on PATH and frontend working directory so the checked-in relative fixture path resolves. Same PostgreSQL database and tracing settings retained. |
| Restarted backend briefly refused health connections during imports. | Bounded readiness retries reached `{"status":"ok"}` before tests ran. |
| Backend prints “PyTorch was not found”. | Non-blocking for this suite, which uses the HTTP loopback model rather than local Transformers models. No PyTorch installation added. |
| Background backend task later reported `Shell.NotFoundError`; port 7860 was unavailable. | Occurred after all validation passed. No shutdown exception appeared in the log; cause unconfirmed. Restarted detached with the same runtime settings/database and verified `{"status":"ok"}`. No tests rerun after this final restart. |
| New A2A node overlaps the orchestrator's Tools handle. | Move the new node using the canvas before connecting; do not force a click through another node. |
| MCP URL test hook points to a wrapper, not an input. | Fill its nested textbox. Local MCP discovery now works after the runtime restart. |
| A2A component span in Tool Mode describes tool construction, not invocation. | Expand the Agent's trace children and inspect `send_to_agent` execution rather than the component's tool-definition output. |
| Escape did not close the MCP output dialog while assistant onboarding was also present. | Dismiss onboarding and use the output dialog's explicit Close button before opening Settings. MCP tool output was already correct. |
| Bootstrap can open a template modal or seed a flow. | Shell checks disable both; feature checks must explicitly navigate to their own flow. |
| Browser raw `fetch` hits the app's `Accept-Language` interceptor. | Tests now use Playwright's authenticated `page.request` for setup and cleanup. The application interceptor itself is not changed. |
| Memory embeddings model is disabled by default. | Enable `OpenAI::embeddings::text-embedding-3-small`; refresh the picker if its catalog is stale. |
| Traces were globally disabled in the default E2E backend config. | Use the existing local backend with `LANGFLOW_DEACTIVATE_TRACING=false`; do not change global config. |
| Local environment inherits the Kubernetes job queue. | Override `LANGFLOW_JOB_QUEUE_TYPE=asyncio` for local commands. Existing backend has no queue override and uses the runtime's `asyncio` default. |
| Local “Storage upgrade needs attention” PVC warning. | Known environment artifact; not fixed by these tests. |
| Repository has no CodeGraph index. | Use normal file tools; no index created. |
| Initial instructions search entered sibling infrastructure folders and got permission errors. | No files changed; subsequent searches are scoped to this repository. |

## Validation

Final combined Playwright run: **13/13 passed**, one Chromium worker, zero
retries and zero skips (4.8 minutes). Follow-up shell/Memories run with the
strengthened `#body.dark` and active-memory-switch assertions: **4/4 passed**.

Shell and Memories: 4/4 passed with scoped flow/memory cleanup. A2A: existing
4/4 passed; new component coverage also passed. Traces: 2/2 passed, including
successful execution, span details, download, and flow-scoped clear.
Orchestrator passed: the loopback model invoked `send_to_agent` and its execution
span contains the specialist's actual reply. MCP passed: server creation, tool
discovery, real local execution/output, Settings deletion and cleanup.
No live-provider run is required.

Targeted Jest: 4 suites / 23 tests passed (Memories main content/sidebar and
trace details/span tree). Biome checks cover the six specs and the new hook.

PostgreSQL verification: “Support & Research Hub”, all three named demo flows,
both published A2A specialists, and “Support Memory” remain present.

## Running the targeted suite

Run from `src/frontend` with the existing local backend on port 7860, Vite on
3000, and the loopback OpenAI stub on 8787:

```sh
LANGFLOW_JOB_QUEUE_TYPE=asyncio LANGFLOW_DEACTIVATE_TRACING=false \
npx playwright test \
  tests/core/features/intugle-features.spec.ts \
  tests/core/features/memories-e2e.spec.ts \
  tests/core/features/a2a-agent-tab.spec.ts \
  tests/core/features/traces.spec.ts \
  tests/core/features/mcp-e2e.spec.ts \
  tests/core/features/orchestrator-e2e.spec.ts \
  --project=chromium --workers=1 --retries=0
```

The backend itself must have tracing enabled. The default global Playwright
configuration explicitly disables it when spawning a backend; the command above
does not override that config value. Reuse a backend started with
`LANGFLOW_DEACTIVATE_TRACING=false`, `LANGFLOW_JOB_QUEUE_TYPE=asyncio`,
`LANGFLOW_A2A_ENABLED=true`, and `LANGFLOW_AUTO_LOGIN=true`. Keep its virtualenv
on `PATH` and its working directory at `src/frontend` for the MCP Python fixture.
Use `OPENAI_BASE_URL=http://127.0.0.1:8787/v1` and the loopback test key, with
`LANGFLOW_SSRF_ALLOWED_HOSTS=127.0.0.1` and
`LANGFLOW_PROVIDER_CREDENTIAL_ALLOWED_HOSTS=http://127.0.0.1`.

Trace assertions intentionally fail when tracing is disabled; they never skip.
