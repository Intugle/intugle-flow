# Upgrade E2E issue log

## Scope

Deterministic Playwright checks use the loopback OpenAI stub, one worker, and no
subagents. Preserve the PostgreSQL “Support & Research Hub” demo; never delete
all flows or memories.

## PR review status

PR: [Intugle/intugle-flow#10](https://github.com/Intugle/intugle-flow/pull/10)

Branch: `chore/upgrade-langflow-main` → `main`

- Upstream upgrade and Intugle customizations are ready for review. `docs/` is
  **retained**; the earlier removal was reverted.
- Combined deterministic feature suite: **13/13 passed**. New export/import
  regression: **1/1 passed**, with deployed-dev and dev-export-to-local checks
  also passing.
- Storage upgrade / owner-rename suites: **52 passed**. The actual copied
  `NewDocument` source is safely rejected without changing its source or cached
  counts; valid native fixture stores migrate successfully.
- Supplied export corpus: **5/6 preservation checks passed**. SAP loses one
  structured-file edge and changes three Azure model selections in the current
  local environment with unavailable/redacted credentials.

**Not deployment-ready:** recover or rebuild the correct `NewDocument` store,
resolve/verify SAP edge and model preservation, and complete staging image,
auth/SSO and security-scan checks before rollout. Keep the storage warning and
original data; a successful safety check is not data recovery.

PR tooling initially resolved the upstream GitHub repository, so all PR/push
operations explicitly target the Intugle fork. The remote PR head was verified
as an ancestor of this branch; no force push is required.

GitHub's push notice reports **61 vulnerabilities on the existing default
branch** (3 critical, 9 high, 22 moderate, 27 low). This is not a scan of the
upgrade branch; image/dependency scanning remains a rollout gate.

`gh pr edit` hit GitHub's deprecated Projects-classic query. The PR description
was updated successfully through the REST API instead.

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
| Local “Storage upgrade needs attention” warning. | Verified status API: legacy knowledge base `NewDocument` (`a8368ca3-bd53-4632-8244-9cdb5a649695`) reports `legacy_source_missing`. Inventory scan is complete with zero issues; no memory base is flagged. This is a missing legacy storage source, not a generic PVC warning. Do not disable migration safeguards globally or delete the base without confirming it is obsolete. |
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

## Deployed dev comparison and export/import (2026-12-09)

### Storage investigation

- Used the existing authenticated browser session; no supplied credentials were
  written to files or logs.
- `dev.intugle.ai` → sidebar **Intugle Flow** successfully opens
  `https://flow-dev.intugle.ai/flows`.
- Kubernetes namespace `langflow`: all five listed pods were Running/Ready.
  Backend image is `intugle-flow-backend:latest`; its shared PVC is mounted at
  `/app/data`. The deployed database migration head is `d19e7b3c5a42`, while the
  upgraded local rehearsal is at `b7c9d1e3f508`.
- The deployed storage-status endpoint returns 404: that deployment does not
  expose the upgraded migration-status API. Its absence of a banner does **not**
  establish storage health.
- The same `NewDocument` ID exists in the deployed PostgreSQL database. It is
  marked `ready`, backend `chroma`, with cached counts of 222 chunks / 36,963
  words and an empty backend configuration.
- Its legacy directory exists at
  `/app/data/langflow/knowledge_bases/<owner>/NewDocument`, but `chroma.sqlite3`
  is **0 bytes**. Read-only SQLite inspection found no `embeddings` table.
  Only the empty SQLite file, a journal and embedding metadata were present.
  Other discovered legacy Chroma files under the same storage root were also
  zero bytes.
- The browser account's Knowledge page lists no bases; `NewDocument` belongs to
  a different stored owner. This is not evidence that the base is obsolete.
- **Decision:** keep the warning. Find a valid vector-store backup or confirm
  original documents and rebuild the base. Cached PostgreSQL/metadata counts
  alone cannot recover or verify the vectors. No existing knowledge base, PVC,
  migration state or document was changed; no migration/re-ingestion was run.

### Export/import results

- **Deployed UI: passed.** Seeded an isolated no-LLM chat echo flow, used
  **Share → Export**, and left **Save with my API keys** unchecked.
  The downloaded JSON parsed successfully and contained no populated credential
  fields. Sidebar **Upload a flow** imported it as a new `(1)` flow, preserving
  description, three node types, one edge and component values. Import
  regenerated node IDs and remapped the edge, as expected.
- The imported deployed flow completed in Playground and returned
  `E2E export import echo verified` verbatim. Both test-created deployed flows
  were deleted by their exact IDs; verification found zero remaining test flows
  and the original six account-visible flows.
- **Upgraded local round trip: passed.** Added
  `src/frontend/tests/core/features/flow-export-import.spec.ts`. It checks JSON
  download, excluded-key selection, duplicate-name handling, preserved graph
  wiring/default input/description, unchanged original flow and successful
  imported-flow execution. It cleans up only its own flow IDs.
- **Cross-version compatibility: passed.** Imported the actual deployed JSON
  through the upgraded local UI, verified three nodes / one edge and an exact
  Playground echo, then deleted only that local test flow.
- The non-secret deployed test export is retained at
  `/tmp/opencode/dev-flow-export-03ed61a3.json`; it is not a committed fixture.
  Flow JSON export/import does not prove knowledge-vector storage recovery.

### Additional issues encountered

| Issue | Resolution / limit |
| --- | --- |
| Pod Python could not resolve `langflow` distribution metadata. | Compared deployment image and database migration head instead; no runtime packages installed or changed. |
| Clicking the assistant onboarding dismissal unexpectedly added a default custom node to the isolated test canvas. | Verified the actual exported/imported graph (three nodes / one edge). No existing flow was affected; attribution to app versus desktop pointer automation is unconfirmed. |
| Full browser navigation hit the test editor's unsaved-changes dialog. | Used project navigation and waited for the existing save to finish. |
| Desktop browser refused a native file picker. | Used the actual generated file input with `browser.files.upload`; import succeeded. |
| First local round-trip run failed fixture teardown on an unsettled flow-list GET after upload. | Wait for the imported card to render before navigating away. Repeat run passed without suppressing request/error checks. |

## Actual NewDocument upgrade sandbox and supplied exports

### Upgrade process

- Copied only the dev `NewDocument` directory to
  `/tmp/opencode/newdocument-legacy-copy` using read-only Kubernetes access.
  Ran the actual upgrade coordinator against that copy with an isolated SQLite
  application database, not the deployed database or the saved demo.
- **New evidence:** the copied sidecar ID is
  `b9fc02ce-229b-4743-98b8-6406bbad904e`, not the database's
  `a8368ca3-bd53-4632-8244-9cdb5a649695`. Its counts are zero. A same-name directory
  alone therefore does not establish provenance for the original 222 chunks.
- With the actual copied empty SQLite file, journal and sidecar, upgrade and retry
  both finish fenced as `needs_attention` / `validation_failed`. Backend remains
  Chroma, generation remains 1, PostgreSQL-equivalent cached counts remain
  222 chunks / 36,963 words, and source fingerprints remain unchanged. No empty
  SQLite replacement is activated.
- Added a repeatable backend regression test for a zero-byte `NewDocument`
  source, covering both matching and stale/zero-count sidecars.
- **Success path also passed:** real native Chroma fixture stores from versions
  0.5.23 and 1.5.9 migrate automatically and under a managed receipt, preserving
  239 documents, vectors, updates/deletions and source fingerprints. These are
  valid fixture stores, **not recovered NewDocument data**.
- Storage-upgrade and owner-rename suites: **52 passed**, sequentially. One
  existing Starlette/httpx deprecation warning; no dependencies changed.
- Actual-copy result: `/tmp/opencode/newdocument-upgrade-result.json`.
  Reproducer: `/tmp/opencode/verify-newdocument-upgrade.py`.
- The first actual-copy check incorrectly assumed the sidecar counts/ID matched
  PostgreSQL. Inspection corrected that assumption. Source attribution in the
  controlled current-owner layout succeeds, then native reader validation fails;
  it is not the same failure stage as the original local missing-directory case.

### Six supplied flow files

Imported each file through the upgraded local sidebar, opened its canvas, and
exported it through Share → Export. Compared node types/counts, edge topology,
non-secret field values and model identities. Internal `_frontend_*` flow/folder
IDs are correctly regenerated and are not treated as user configuration.

Used redacted in-memory copies for populated credential fields. Did not alter
the originals or execute these flows' external integrations. Every temporary
flow was deleted by its exact ID; original-file SHA-256 checks passed.

| Supplied file | Bytes | Nodes | Edges imported → exported | Result |
| --- | ---: | ---: | ---: | --- |
| `api_request_testinggg.json` | 89,048 | 3 | 2 → 2 | Pass |
| `Data Operations.json` | 217,931 | 3 | 2 → 2 | Pass |
| `Invoice Handler (4).json` | 103,566 | 7 | 7 → 7 | Pass |
| `Material Standardization SAP (3).json` | 738,695 | 20 | 21 → 20 | **Fail — edge and model preservation** |
| `webhook_testingggg.json` | 44,525 | 4 | 2 → 2 | Pass |
| `whatsapp healthcare (8).json` | 522,546 | 22 | 18 → 18 | Pass |

The final runs took approximately 15–22 seconds per file for the whole
import/open/export/check/cleanup sequence; these are not isolated performance
benchmarks.

**SAP findings, reproduced across three runs:**

1. Import preserves all 21 edges. Opening the canvas reduces the File node's
   outputs to `message`, although `selected_output` remains `dataframe`.
   Export then contains only 20 edges: the connection from File's Structured
   Content to `MaterialInputParser.input_df` is gone. The supplied File node has
   no selected `path`, `file_path` or `file_id`; configuring the intended
   structured input file is required. Do not call this round trip lossless.
2. All three Agent nodes initially retain `gpt-4.1` / `Azure AI Foundry` on import.
   The rendered/exported graph changes them to `claude-fable-5-2` / `Anthropic`
   in the current local catalog with redacted credentials. The auto-selection
   hook replaces a stale selection with its first available option. Provider
   setup must be verified, and an explicit saved model should not be assumed
   preserved under unavailable-provider conditions.

The first WhatsApp comparison flagged regenerated private frontend IDs; after
excluding those metadata fields, all 22 nodes, 18 edges and non-secret settings
passed. The SAP failure remains open; no production behavior or supplied flow
file was changed to force a pass.

Results: `/tmp/opencode/provided-flow-export-results.json`.
Repeatable corpus check (run from `src/frontend` with the local stack running):

```sh
LANGFLOW_JOB_QUEUE_TYPE=asyncio node /tmp/opencode/verify-provided-flow-exports.mjs \
  /home/sujay-suryavanshi/intugle/api-ui/intugle-flow-exports
```

The check exits nonzero while the SAP preservation findings remain.
