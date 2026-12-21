# Upgrade E2E issue log

Release-oriented index: [deployment/README.md](deployment/README.md).
Use its handoff, model inventory, database and Vault records for staging;
this file preserves chronological observations, including superseded settings.

## Scope

Deterministic Playwright checks use the loopback OpenAI stub, one worker, and no
subagents. Preserve the PostgreSQL “Support & Research Hub” demo; never delete
all flows or memories.

## PR review status

PR: [Intugle/intugle-flow#10](https://github.com/Intugle/intugle-flow/pull/10)

Branch: `chore/upgrade-langflow-main` → `main`

The PR has since been merged to `main`; the deployment gates below remain open.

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

## Backend multi-platform image build timeout

- The reported ARM64 dependency-install step failed fetching
  `https://pypi.org/simple/networkx/` after uv's default retries. AMD64 was
  canceled as a consequence. This error does not establish a package-resolution
  or ARM64 wheel incompatibility.
- Set `UV_HTTP_TIMEOUT=180` and `UV_HTTP_RETRIES=5` in the Dockerfile's **builder
  stage only**. Both settings are supported by its pinned uv 0.10.4; uv defaults
  are a 30-second HTTP read timeout and three retries. Package versions, TLS
  verification, indexes, and the runtime environment are unchanged.
- A cache-only Buildx probe using the same UBI Python 3.14 image and uv version
  installed/imported `networkx` successfully on AMD64 and ARM64. The AMD64
  download took about 85 seconds; ARM64 completed its step in about 32 seconds.
  This verifies the network/package step, not the complete dependency set.
- The Docker client could not resolve the probe Dockerfile under host `/tmp`;
  passing that approved file through standard input worked. The user's
  untracked `Dockerfile.nettest` was preserved.
- Longer timeouts/retries mitigate slow/transient PyPI responses, but do not
  repair DNS/proxy/network outages and can make a failed build take longer.
  No registry image was pushed during this investigation.

## Keep-all-providers / AMD64 build optimization

User-selected scope: **keep all existing providers**, build **AMD64 only** for
the currently inspected AKS cluster (all eight inspected nodes are AMD64).

- Buildx retained the canceled full-build records even after the harness lost
  its shell tracking/log. One record resolved 557 ARM64 packages in about
  21 minutes and 561 AMD64 packages in about 68 minutes before downloading.
  The final error was cancellation, not a completed image or a proven package
  incompatibility.
- Added `scripts/ci/export_backend_requirements.py`: export the frozen workspace
  lock for base, SDK, LFX and **all 29 existing bundle projects**, with the same
  `all-no-torch` and PostgreSQL extras and no development groups.
  The Docker dependency-export stage completed in **0.4 seconds**.
- Install the pinned third-party requirements separately from local source code,
  preserving the uv cache and allowing source-only changes to reuse dependency
  layers. Local packages are installed without re-resolving dependencies; the
  existing release-wheel checks and final `uv pip check` remain mandatory.
- Charts and the explicit memory/Azure additions remain installed. Plotly and
  Kaleido are not in the current workspace lock, so their small additional
  dependency set still resolves with the runtime lock as constraints.
- Replace the Git metapackage with `git-core` plus explicit SSH clients, and omit
  RPM documentation from installation. Git/SSH and all provider packages remain;
  no SDK, core functionality, compiler calibration or validation was removed.
  Keeping all providers limits how much the final image can shrink.
- **Runtime dependency compatibility:** the workspace's `packaging==26.4`
  override exists for dev-only `virtualenv>=21.15.6`, but LFX, langchainhub and
  installed legacy tracing/provider SDKs require packaging below 25/26.
  A local dependency check exposed those conflicts. The runtime export pins
  `packaging==24.2`, within those SDK ranges, and refuses to do so if runtime
  `virtualenv` appears. The workspace lock is not modified. OSV reported no
  advisories for packaging 24.2 at inspection time; this is not a full image
  security scan.
- Export-helper unit tests: **3 passed**; Ruff checks passed.
- The first optimized build hit a separate runtime **pip** download timeout at
  `files.pythonhosted.org`, canceling the dependency install. That step now uses
  the same cached uv downloader with timeout/retries and still installs exactly
  `pip==26.2.2`; TLS and package checks are not disabled.
- The complete AMD64 image is validated locally as
  `intugle-flow-backend:optimized-check`, without pushing to the registry.
  Verified timings, size and runtime checks are recorded below; percentage size
  savings against a completed baseline are not available.
- The user's untracked `Dockerfile.nettest` remains untouched.

After successful validation, the deployment build command is:

```sh
# One-time setup; already completed in this session.
docker buildx create \
  --name intugle-host \
  --driver docker-container \
  --driver-opt network=host \
  --buildkitd-flags '--allow-insecure-entitlement network.host'

docker buildx build \
  --builder intugle-host \
  --platform linux/amd64 \
  --network=host \
  --allow=network.host \
  -t ontolitedevindiasouth.azurecr.io/intugle-flow-backend:latest \
  -f docker/build_and_push_backend.Dockerfile \
  --push .
```

Host networking was requested for the next build to avoid the build sandbox's
network path during IPv4/IPv6 troubleshooting. It does not force a particular IP
family or change the deployed container's network mode. BuildKit must permit the
`network.host` entitlement; do not disable TLS verification. With a
docker-container builder, the host namespace is the BuildKit daemon's namespace,
so using the physical host's network may also require a host-networked builder.
Do not replace/prune the current builder or start a duplicate build while its
existing build is still unfinished.

The original AMD64 validation build remained running after the harness reported
`Shell.NotFoundError` (confirmed by Buildx and its process at 19 minutes).
Attempting to stop that specific process was denied by the OS; no permission
escalation was attempted. The separate `intugle-host` builder is now configured
without changing the selected/default builder. Its first build uses its own
cache; the previous builder/cache remain intact. The existing build must be
canceled through its terminal/task controls before a new validation build starts.

On the next verification the original process had already exited, Buildx marked
its 24-minute record as Error, and no `optimized-check` image existed. No kill or
cache removal was needed. A new AMD64 validation build was started in the
background on `intugle-host` with `--network=host --allow=network.host --load`,
using only the local `intugle-flow-backend:optimized-check` tag. No registry push
was requested; its final result and image size remain pending.

### Verified host-networked build result

- **Completed successfully:** cold AMD64 build on `intugle-host` in **6 minutes
  44 seconds** (Buildx record `1lgg3640xyettcj6fobr4c5q3`), versus earlier builds
  canceled at approximately 100 minutes. This is not a percentage comparison
  against a completed baseline build.
- Third-party installation resolved **526 packages in 1.95 seconds**, prepared
  them in about 55 seconds, and completed the dependency/chart step in about
  70 seconds. The 32 local projects resolved in 6 ms and installed in about
  6 seconds including wheel builds.
- Final compatibility check: **564 installed packages compatible**. The source
  lxml rebuild and checks against UBI's libxml2 2.12.5 / libxslt 1.1.39 passed;
  the forbidden-accelerate check also passed.
- Local image: `intugle-flow-backend:optimized-check`, AMD64, image ID
  `sha256:70acbce3086c8007d0126dd265dd29aed5a35d0f7ed4ed832e65d45a73928d04`.
  Uncompressed Docker image size is **2,777,760,475 bytes (2.78 GB / 2.59 GiB)**.
  Compressed registry size and percentage size savings were not measured.
- Runtime inspection verified base 1.13.5, SDK, LFX and **all 29 standalone
  bundle distributions**, Plotly/Kaleido imports, packaging 24.2 and UID 1000.
- Isolated network-disabled container startup, including fresh SQLite migrations
  and an ASGI `/health` request, passed with HTTP 200 / `{"status":"ok"}`. No dev
  database, shared storage, provider API or saved flow was touched.
- The first smoke command had a test-script syntax typo; corrected without
  changing the image. Fresh startup then correctly rejected the missing
  superuser password with auto-login disabled. Repeating with a generated
  ephemeral password passed; the password was not printed or stored in the
  repository. **Production must configure `LANGFLOW_SUPERUSER_PASSWORD` as a
  secret**, rather than bypassing authentication.
- Non-blocking SDK deprecation warnings were emitted by Sentry/Opik and
  TwelveLabs/Pydantic during startup. Detailed smoke output is at
  `/tmp/opencode/backend-image-smoke.log`.
- No registry push was performed. All-provider scope was preserved; the
  remaining large native/SDK dependencies limit further image-size reduction
  without changing that scope. Existing SAP/data-recovery/security rollout gates
  remain separate from this successful image-build verification.

## Requested restart in Kubernetes namespace `langflow`

- Restarted only the application resources:
  `statefulset/langflow-service`, `deployment/langflow-service-frontend`, and
  `deployment/langflow-service-messaging`. PostgreSQL and Redis were not restarted.
- All three were Ready before restart and use `imagePullPolicy: Always`.
  Only restart annotations were changed; configured image names were not changed.
- The optimized backend image was built locally and was not published by this
  agent. A restart therefore does not establish that this local image is deployed.
  Docker's ACR inspection returned 401 with this session's credentials; cluster
  pull credentials are separate. No authentication bypass/retry was attempted.
- Started background rollout-status watches (180-second timeout per workload)
  and a bounded 90-second application-log capture; both completed successfully.
- Verified all three application workloads are 1/1 Ready; all five namespace
  pods are Running/Ready with zero restart counts. PostgreSQL/Redis retain their
  pre-existing pod creation timestamps. Backend `/health` returns HTTP 200 /
  `{"status":"ok"}`.
- The capture contains 2,537 lines and includes all three new application pods.
  ANSI formatting caused the first word-boundary filter to miss diagnostics;
  reviewing and stripping those codes corrected the result.
  There is **one PermissionError** while attempting `chmod(0600)` on
  `/app/data/langflow/secret_key`, **2,125 warning-level lines** about unset
  `FLOW_ID` / `COMPONENT_ID` / `FIELD_NAME`, and **8 deprecation lines**.
  No HTTP 4xx/5xx lines were found. Messaging explicitly logged successful startup.
  Private log file: `/tmp/opencode/langflow-rollout-krnsHr.log`.
- Read-only metadata inspection: the process is UID/GID 1000, but `secret_key`
  is mode **0777**, owned by UID 0 / GID 1000, on an `azurefile-csi` PVC.
  The application remains Ready and healthy, but secure key permissions/storage
  need remediation. No file contents were read, key rotated, permissions changed,
  or storage configuration modified.
- Resulting image digests **match the pre-restart digests**:
  backend `3a50a2a39fbb…`, frontend `e7c31a9a9c75…`, messaging `e2eb432b2cf6…`.
  This was a restart of existing registry images, not deployment of the local
  `optimized-check` backend. Publishing an image and selecting its digest are
  separate actions that were not performed here.
- Monitoring was bounded to 90 seconds, not an ongoing unattended watch.

## Deployed dev verification — 2026-12-10

### Published/deployed images

- **Confirmed:** ACR backend `latest` and the running `langflow-service-0` pod
  both reference index digest
  `sha256:2fed301758b769a8b811630525b0ed9993244763ee9c1f8ae729cb574cef7ec0`,
  replacing the previous `3a50…` image. The index contains an AMD64 image and
  its attestation; its compressed image layers total **852,493,151 bytes**.
- AMD64 manifest: `73a93cbde7fad74fb8cbba246c346df62caf178f2827b673852cd83e29e463e8`.
  Published config digest: `8299c369ec02e29945e14003ddfaefd08ffb0db1df11bd3d4a4f12197adbf225`.
  This is a published rebuild, not byte-identical to the earlier local config
  `70ac…`; runtime package versions were verified directly.
- Backend/LFX 1.13.5, packaging 24.2, pip 26.2.2, Plotly 7.2.0, Kaleido 1.5.2,
  UID 1000 and **29 unique standalone bundle distributions** were confirmed.
  Distribution discovery lists aliases twice through lib/lib64, so a raw count
  of 58 is not 58 different bundles.
- ACR frontend `latest` matches the running frontend at `e7c31a9a9c75…`.
  All five namespace pods remain Ready with zero restart counts.

### PostgreSQL migration

- **Schema upgrade passed:** deployed PostgreSQL `alembic_version` is
  `b7c9d1e3f508`, matching the single migration head bundled in the running image.
  Startup logs show PostgreSQL transactional migration execution.
- Verified storage-migration ledger, Memory, trace/span and A2A task/checkpoint
  tables exist. The new storage columns and ledger are active.
- **Vector-data recovery has not passed:** `NewDocument` remains Chroma,
  `needs_attention`, with 222 cached chunks. Its ledger reports
  `legacy_source_missing` in the discovered phase. This is distinct from a
  failed Alembic schema migration; no retry or data repair was performed.

### Live feature checks

| Feature | Result | Evidence / limit |
| --- | --- | --- |
| Dev sidebar → Intugle Flow | Pass | Existing authenticated session navigated from `dev.intugle.ai` to `flow-dev.intugle.ai/flows`. |
| Branding/theme | Pass | Intugle Flow document title; header toggle changed both `aria-pressed` and `#body.dark`, then restored the original theme. |
| A2A publish/conversation | Pass with HTTPS issue | Published a temporary no-LLM agent, loaded its card and completed two exact-echo turns using a temporary API key. Card advertises HTTP; see below. |
| Playground | Pass | Temporary chat-input/output graph completed and returned the exact test message. |
| Traces | Pass | All three test runs appeared; span tree and input/output inspected; JSON download contained three runs; flow-scoped Clear All returned zero runs. |
| Flow export/import | Pass | Downloaded valid JSON with credentials excluded; imported as a separate `(1)` flow with two regenerated node IDs and remapped edge; description preserved, original unchanged, imported echo execution passed. |
| Memories | Blocked | Tab and creation modal render; SQLite Local is offered, but no configured/enabled embedding model is available. No memory was created. Persistence configuration is unsafe as described below. |
| Model-driven Agent/orchestration | Blocked | This account has no configured providers and all model-enable flags are false. Credentials/policy were not changed and no live LLM was invoked. |
| MCP tool execution | Blocked by policy | New STDIO server creation returned 403: admin-only while custom execution is restricted. Existing project-server tool discovery hits the same guard. No permission bypass or tool execution attempted after confirmation. |

### Remaining dev blockers

1. **Ephemeral vector root:** effective settings are
   `knowledge_bases_dir="~/.langflow/knowledge_bases"` with `HOME=/tmp`, resolving
   to `/tmp/.langflow/knowledge_bases`. `LANGFLOW_KNOWLEDGE_BASES_DIR` is unset;
   `/tmp` is confirmed to be a Kubernetes `emptyDir`, while the persistent data
   volume is mounted at `/app/data`. New SQLite vector
   data would not survive pod replacement. Configure supported persistent
   storage before enabling Memory/KB creation. Do not blindly put SQLite on the
   existing Azure Files share; its filesystem/locking/migration support must be
   validated, or use an appropriate block/local or remote vector backend.
2. **NewDocument source recovery:** resolve the correct source/identity and its
   persisted directory, not merely the database counts or same-name empty
   sidecar. The stored 222 chunks have not been recovered.
3. **HTTPS forwarding/public URL:** `/api/v1/models/` redirects with 307 to
   `http://flow-dev.intugle.ai/api/v1/models`; the browser blocks that downgrade.
   The canonical `/api/v1/models` returns 200. Published A2A cards likewise
   advertise an HTTP JSON-RPC URL, although the built-in UI uses HTTPS and its
   test passes. Correct trusted proxy forwarding/public URL generation before
   relying on external clients; do not disable mixed-content/TLS protection.
4. **Model setup:** current account provider status is unconfigured/disabled,
   and model flags are false. Provider credentials and explicit model policy
   setup are needed for real Agent runs and embedding-backed Memories.
5. **Secret-key permissions:** metadata still reports mode 0777 on the Azure
   Files-backed secret-key file. No key value was exposed, rotated or changed;
   secure storage/permissions still need remediation.
6. **MCP access:** use an authorized administrator to test STDIO, or a suitably
   approved HTTP server for standard users. Tool-list update returned HTTP 200
   at the outer component endpoint but logged the underlying 403/ValueError;
   the optimistic node disappeared during this failed discovery. Do not count
   that as successful tool execution.

### Cleanup and testing limits

- Deleted all four temporary flow IDs through the authenticated API (response:
  `deleted: 4`) and the temporary API key (200). API and PostgreSQL verification
  show zero remaining test flows/key; the original six account-visible flows
  remain. Existing flow/data configuration was not changed.
- The small temporary MCP echo script was compiled/written only under pod `/tmp`,
  never executed through the denied server configuration, and removed. No
  persistent server was created; existing MCP settings/permissions were unchanged.
- Export artifact: `/tmp/opencode/dev-verification-export-f57cf095.json`.
  Initial deployed startup/migration log capture:
  `/tmp/opencode/langflow-dev-check-GWghIi.log`.
- Native picker restrictions were handled using the actual file input. One
  diagnostic JSON parse tried to parse a truncated retained network body; that
  was a diagnostic-tool limit, not an import failure.
- Tests were sequential and used no skills/subagents or live LLMs. No rollout,
  image publication, credentials/model-policy changes, migrations or storage
  repairs were initiated during this verification.

## Authorized dev remediation — 2026-12-10

This section supersedes the configuration/provider blockers in the initial dev
verification above. The schema upgrade is complete; legacy data recovery is not.

### Applied configuration and backup

- Created `langflow-vector-storage`: **20 GiB / ReadWriteOnce / managed-csi**.
  The backend now uses `/app/vector-store/knowledge_bases` on Azure Disk, not
  ephemeral `/tmp` or Azure Files SMB for SQLite vectors.
- Preserved the existing signing key exactly in `langflow-signing-key`. Mounted
  the Secret read-only at `/run/langflow-signing-key`; after comparing the raw
  file, Secret and protected backup byte-for-byte, atomically replaced only
  `/app/data/langflow/secret_key` with a symlink to the Secret. Effective mode is
  **0440**. Key continuity and the symlink survived pod replacement. No rotation
  or credential values were printed.
- The first full `pg_dump` exceeded PostgreSQL's **192 MiB** memory limit and
  caused an OOM restart. Its partial output is invalid and must not be restored.
  A scoped `NewDocument` backup succeeded. Raised PostgreSQL's memory limit to
  **1 GiB**, memory request to **256 MiB**, and CPU limit to **500m**; the rollout
  completed. A subsequent full custom-format dump succeeded (**25,925,210 bytes**).
  A restore rehearsal of that dump has not been performed.
- Protected backups and applied JSON patches are under
  `/tmp/opencode/intugle-dev-remediation-2pzip2pn/`; these include secrets and are
  **not repository artifacts**. Do not publish them.
- Sanitized repository artifacts:
  `deployment/dev-vector-storage.yaml` and
  `deployment/dev-backend-remediation.patch.yaml`, plus
  `deployment/dev-postgresql-resources.patch.yaml`.
  The latter is a strategic merge patch for `langflow/langflow-service`, not a
  complete StatefulSet. Secrets must already exist with the preserved/validated
  values; never regenerate the signing key. On a fresh instance, provision the
  config-path symlink to `/run/langflow-signing-key/secret_key` before startup.
  Do not apply it to other environments without validating their storage and
  proxy boundaries.

### HTTPS forwarding

- Updated only the `flow-dev.intugle.ai` block in the **init-container config
  source** of `dev/dev-gateway`, not just its generated runtime file.
- Each of the three proxy locations now overwrites these headers:

  ```nginx
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Host $host;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Real-IP $remote_addr;
  ```

  Preserve escaped nginx variables in the init-container shell heredoc.
- Langflow's Gunicorn worker explicitly overrides `FORWARDED_ALLOW_IPS`.
  Enabled the supported `LANGFLOW_RATE_LIMIT_TRUST_PROXY=true` setting and
  removed the ineffective environment override. This setting trusts **all**
  incoming peers: keep the backend private and ensure only trusted gateway
  traffic can reach it. A restrictive NetworkPolicy was not added/verified.
- Gateway rollout and `nginx -t` passed. The public trailing-slash models URL
  now returns **307 to `https://flow-dev.intugle.ai/api/v1/models`**.
  Supplying spoofed forwarded-protocol/host/client-IP headers still redirects
  to the canonical HTTPS URL. The backend service is confirmed **ClusterIP**.
  Health returns **200**. Published A2A card URLs were not separately retested
  after this correction.

### Provider and persistent Memory checks

- Validated shared dev database credentials without printing them:
  Azure `gpt-4.1` completion and `text-embedding-3-small` embeddings
  (**1536 dimensions**); Google `gemini-2.5-flash` completion; AWS STS identity
  and a tiny Bedrock completion in `ap-south-1`.
- Added provider environment references to `langflow-dev-model-credentials`.
  Enabled only the three validated Azure/Google model selections for the
  authenticated test account through the application API. Other users' model
  enablement was not modified. Kept all installed provider bundles.
- A disposable Chat Input → Agent → Chat Output flow returned **200 / `OK`**
  using Azure `gpt-4.1`, and **200 / `OK.`** using Google `gemini-2.5-flash`.
  AWS was verified directly through its SDK, not through an application Agent.
- A disposable SQLite Memory using Azure embeddings accepted a manual flush
  (**202**) and ingested both chat messages. After backend pod replacement,
  its API still returned **two messages**. The PVC's `vectors.sqlite3`
  retained **two chunks**, and `PRAGMA integrity_check` returned **ok**.
  A semantic retrieval query was not tested.
- Authenticated project **Streamable HTTP MCP** works for the standard user:
  initialize **200**, initialized notification **202**, tools/list **200**.
  Endpoint:
  `/api/v1/mcp/project/{project_id}/streamable`.
  No listed user flow was invoked. STDIO remains intentionally admin-only;
  no restriction was bypassed.
- Removed the disposable Memory and flow; authenticated GETs confirm **404**.
  All three temporary API keys were deleted, and the API reports zero remaining
  remediation keys. The original six account-visible flows remain.
  Memory deletion left its SQLite file on disk; removed only the test-owned
  storage directory identified by its exact owner and knowledge-base UUID.
  Backend/PVC server-side dry-runs and mount/key/proxy assertions passed.

### Recovery blockers and limits

- Both current storage and the **2026-11-25T08:57:21Z Azure Files snapshot**
  contain a **zero-byte `NewDocument/chroma.sqlite3`**, a journal and a zero-count
  sidecar, not a usable vector backup. The owner's current/snapshot upload folder
  contains only `metadata_columns.csv`, not the original PDF.
- `NewDocument` retains its original ID, owner and cached **222 chunks /
  36,963 words**. It remains fenced as `needs_attention / legacy_source_missing`.
  Cached counts are not source text or recovered vectors. The user will supply
  the **original PDF** before a faithful rebuild/recovery is attempted.
- Vault is initialized but **sealed (503)**. The provided access token cannot
  unseal it. Inline validated dev provider credentials allowed these checks;
  Vault unsealing still requires its authorized operators.
- Historical Azure Files snapshots and protected backups retain the original
  signing key; their access controls remain important. They were not deleted.
- SAP export edge/model preservation, image security scanning, and a complete
  end-to-end regression rerun remain open. Original exports and the saved local
  Support & Research Hub demo were not changed.

## Correct dev Vault and credential reconciliation — 2026-12-10

- The user identified the actual dev Vault as **`vault/vault-autounseal-0`**,
  service `vault-autounseal.vault.svc.cluster.local:8200`. The earlier sealed
  `dev/dev-vault` check targeted a different instance and is **not a blocker
  for the correct dev Vault**.
- From the Langflow pod, the correct Vault's health returned **200**,
  initialized, unsealed, active, version **1.21.2**. The supplied token's
  self-lookup returned **200**. It has **root** policy; it was used only for
  this authorized verification and was **not** injected into Langflow.
  Runtime Vault integration must use a suitably scoped workload identity/token,
  not this root credential.
- Read only the selected shared dev `public.llm_models.cred_path` references
  using the **KV v2** mount `dev/subscriptions/`. No subscription-specific
  credential was assigned to the shared application; no Vault secret was
  written, token created, policy changed or sealing configuration modified.
- Vault Azure `gpt-4.1` and Google `gemini-2.5-flash` API keys match the
  previously validated deployed values. Azure tiny completions passed for
  the referenced `gpt-4.1` and separate-resource `gpt-4o-mini` deployments.
  The latter was **not** enabled against the shared `gpt-4.1` endpoint.
- Vault AWS credentials differed from the earlier inline database values.
  Their STS identity and tiny Bedrock completion both passed in `ap-south-1`.
  Backed up the existing provider Secret privately, then replaced **only the
  two AWS credential fields** with those validated shared dev Vault values.
  Azure/Google credentials, AWS region and signing key were unchanged.
- Backend rollout completed. From the new pod, AWS STS identity passed;
  signing-key symlink/byte continuity and effective **0440** mode passed.
  All five Langflow pods are Ready with zero restart counts, health is **200**,
  and the models trailing-slash redirect remains canonical **HTTPS**.
- Vault memory configurations (rows 44 and 78) each validated an Azure `ada`
  embedding deployment with **1536 dimensions**. They differ from the earlier
  inline configurations. Do **not** substitute them for `NewDocument`'s original
  Azure `text-embedding-3-small` selection merely because dimensions match.
- This is a **one-time validated Secret reconciliation**, not automatic Vault
  synchronization. Protected credential reads/backups remain outside the repo.
  No additional model credentials are needed for the tested providers.
  `NewDocument` still awaits the original PDF; SAP export preservation,
  semantic Memory retrieval, A2A-card URL revalidation, full regression/security
  scanning and a backup restore rehearsal remain unverified.

## Regression and remaining dev checks — 2026-12-10

| Check | Result |
| --- | --- |
| Storage upgrade, owner rename, upgrade controller, build requirements export | **74 passed**, one dependency deprecation warning. |
| Full frontend Jest suite | **761 suites / 8,246 tests passed**. This run preceded the subsequent MCP/handle fixes below. |
| Combined feature Playwright suite | **13/14 passed**, one Chromium worker, no retries. Export/import timed out waiting for Share before its assertions ran. |
| Isolated export/import rerun | **1/1 passed**, tracing enabled. Do not erase the initial combined-run loading failure. |
| Full PostgreSQL backup restore | **Passed** in a network-isolated, temporary PostgreSQL 18 container. Restored head `b7c9d1e3f508`, 119 flows and one knowledge base. Original NewDocument ID/owner and `needs_attention` fence preserved. Ownership/grants deliberately excluded; vectors are not part of this dump. Container removed. |
| Live dev A2A | **Passed**: card URL is canonical HTTPS; two JSON-RPC turns returned `ACK` with completed tasks. |
| Live dev Memory retrieval | **Passed**: two ingested messages; Azure `text-embedding-3-small` semantic search returned the expected fictional Juniper desk fixture. Test Memory/flow/key and exact residual SQLite directory removed. |
| Six original supplied exports | **5/6 passed** again, all cleanup/source-hash checks passed. SAP still loses one File edge and changes three Azure model selections in the local stub environment. |
| SAP on authenticated dev | API import retained **20 nodes / 21 edges** and all three Azure `gpt-4.1` selections, but the editor did not render, with template-update 403 and refresh 401 errors. No successful dev UI export or workflow execution is claimed. Test flow removed. |
| Deployed backend vulnerability scan | See scan limits and findings below; **not a clean security gate**. |

Local pre/post E2E resource-ID checks matched all **139 existing flows**;
Support & Research Hub and Support Memory remain present. Removed exactly the
two `a2a-e2e` API keys created during this run. Dev fixtures were removed by their
recorded IDs; user-created flows appearing during testing were retained.

### Image scan findings

- Exact deployed backend index:
  `sha256:2fed301758b769a8b811630525b0ed9993244763ee9c1f8ae729cb574cef7ec0`,
  AMD64. Initial unauthenticated registry access failed; an authenticated full
  scan then timed out after ten minutes without a usable report.
- Authenticated metadata-focused scan completed with updated Trivy DB:
  **0 critical, 28 high, 8 medium, 27 low** findings (**63 unique
  vulnerability/package/version pairs**).
- This scan includes OS and library package vulnerabilities but skips native
  `.so`/`.so.*` file analysis. It is not a complete native-binary/security audit.
- High findings include npm's bundled `tar` **7.5.22** (22 findings;
  fixes include 8.0.0/8.0.2), Python `msgpack` **1.1.2** (fixes 1.2.1/1.2.3),
  `semver` **2.13.0** (3.1.3), `setuptools` **70.3.0** (78.1.1), and
  `urllib3` **2.7.0** (2.8.0). These are scanner findings, not proof of
  exploitability. No dependency changes or image rebuild was made during scanning.
- Report:
  `/tmp/opencode/intugle-deployed-backend-trivy-metadata-20261210.json`.
  Full frontend results:
  `/tmp/opencode/intugle-regression-jest-20261210.json`.
- When pushing the remediation PR branch, GitHub reported **147 vulnerabilities
  on the current default branch** (12 critical, 53 high, 45 moderate, 37 low).
  This supersedes the earlier default-branch notice recorded near the beginning
  of this log, but is not a scan of this PR or the deployed backend image.
  Keep GitHub dependency and image findings as separate release gates.

## Requested MCP, Assistant and flow-access repairs — 2026-12-10

### Explicitly authorized dev policy

The user requested these settings after being told that disabling the policy
allows **every authenticated dev user** to execute backend code:

```text
LANGFLOW_AGENTIC_EXPERIENCE=true
LANGFLOW_ALLOW_CUSTOM_COMPONENTS=true
LANGFLOW_CUSTOM_COMPONENT_ADMIN_ONLY=false
LANGFLOW_BLOCK_CODE_INTERPRETER_COMPONENTS=false
```

- Applied only to `langflow/langflow-service`; rollout passed and health is 200.
  Production was not changed. Authentication remains enabled; signing key,
  persistent storage and provider credentials were retained.
- The earlier “STDIO/Assistant remain admin-only” observations describe the
  prior configuration, not the explicitly requested current dev policy.
  Restrict dev access to trusted users: code execution can access mounted
  provider secrets and application data. The later administrator allowlist does
  **not** limit execution while `CUSTOM_COMPONENT_ADMIN_ONLY=false`.
- Current authenticated `GET /api/v2/mcp/servers?action_count=true` returned
  **200**: `intugle-flow-agentic` has **19 tools**, `lf-starter_project`
  has **8**, both STDIO, with no discovery error.
- The UI Assistant answered **Hello** successfully using Azure `gpt-4.1`,
  with no administrator restriction. No requested flow execution was performed.

### Verified administrator grant

- User explicitly selected **current account only** after identity verification.
  Promoted `workos-1b997aee6dc9`,
  ID `3e4f52d2-9b3d-4920-b619-1868b15c5742`, through the application user
  PATCH API using the existing configured administrator.
- Verified active signed-in identity and ownership before the grant. Browser
  `users/whoami` confirms `is_superuser=true`. No other account or password was
  changed. The temporary native administrator session was logged out.

### Flow-access and edge repair

- Requested flow `8cce1156-7f65-41d1-8579-0b855d04ee8a` is **Multi Agent Flow**,
  owned by the verified account in folder
  `c58ab077-5f5b-4b82-a71e-702e9efa2934`. Both URL forms are supported routes;
  the flow was not missing or owned by a different user.
- After the policy correction, its API returned **200**, and its editor rendered
  with Playground/Share and the original four connections visible.
- Subsequent backup comparison caught a real upgrade edge-loss bug:
  Chat Output changed its input-widget `type` from `str` to `other`, while still
  accepting Message. The editor's edge cleanup removed the last
  Agent → Chat Output connection on autosave.
- Restored only that missing connection through the authenticated flow PATCH,
  using the **current `other` target handle** and preserved Message types.
  Response has **six nodes / four edges**; the repair itself did not change nodes.
  Reopening the exact requested URL preserved all four edges, and the canvas
  displayed all four connections, including Agent → Chat Output.
  Protected before/after snapshots are outside the repository. Existing Agent
  model values were initially empty, and UI hydration selected a default model;
  no Agent provider selection or prompt was manually overwritten.

### Source fixes and deployment distinction

- `api/v2/mcp.py` now reports restricted STDIO discovery as a **per-server error**,
  rather than rejecting the whole server list. It still never launches a
  restricted process; creation/execution guards remain intact. Mixed HTTP/STDIO,
  all three restriction flags and project isolation were tested:
  **71 backend tests passed**.
- `reactflowUtils.ts` preserves compatible `str` → `other` input handles when
  explicit accepted connection types still match. Incompatible/hidden/invalid
  connections still drop. Regression and connected edge-cleanup suites:
  **4 Jest suites / 25 tests passed**; Biome checks passed.
- These source fixes are **local, not rebuilt into the deployed images**.
  Immediate live behavior was repaired by the requested dev configuration and
  canonical saved handle. Other older flows may still require the frontend fix
  before their first upgrade; do not claim a new image was deployed.

### Credential locations

- Shared deployed model credentials:
  Kubernetes Secret **`langflow/langflow-dev-model-credentials`**.
- Source-of-truth dev references: **`vault/vault-autounseal`**, KV v2 mount
  **`dev/subscriptions/`**, referenced by **`legoaidb.public.llm_models.cred_path`**.
  Earlier inline database configurations also contain credentials; they can
  differ from Vault. This remediation is not automatic Vault synchronization.
- User-saved application variables are encrypted in Langflow PostgreSQL's
  **`variable`** table; MCP configuration secrets are encrypted in
  **`mcp_server`**. The preserved signing/encryption key is in
  **`langflow/langflow-signing-key`**, mounted read-only through the config symlink.
  No secret values, root Vault token or passwords were printed or committed.

## Intugle Flow live E2E evaluation — 2026-12-11

Tested `https://flow-dev.intugle.ai/flows` with backend digest
`655bc4e1c2d29b062c097d3ccf2f68f748d6aef33c951cf7f20d5b5649ff46d4` and frontend
digest `e7c31a9a9c75dd0c63a29fd105722ab85416ddd75221e827a0984bb2d4cca64e`.
The dedicated remote-dev Playwright configuration avoids launching a local stack
for live checks. All live-created resources used the unique prefix
`E2E-IF-7961091b-5dec-4c8f-b309-07d6b48be2b3`; supplied exports were imported
only as sanitized, renamed copies. Original flows and `NewDocument` were not
mutated.

### Deterministic and mocked baselines

- The unchanged local combined suite was run three times. The first run was
  **13/14 passed** because `mcp-e2e.spec.ts:23` timed out waiting for
  `sidebar-nav-mcp`; artifacts are under
  `/tmp/opencode/intugle-flow-baseline-run1-artifacts`. Runs two and three each
  passed **14/14**.
- The original mocked Assistant run was **7/8 passed** because its assertion
  expected stale "Langflow Assistant" branding. The corrected assertion says
  "Intugle Flow Assistant"; its isolated UI rerun passed in **33.1 seconds**.
  All eight scenarios therefore pass individually, but a new complete eight-test
  combined rerun was not performed. Evidence:
  `/tmp/opencode/intugle-flow-assistant-mocked.log` and
  `/tmp/opencode/intugle-flow-assistant-ui-rerun.log`.
- The branding-spec correction remains an uncommitted local source change. No
  frontend/backend fix from this evaluation was built or deployed.

### Real Assistant, Agent, A2A and RAG checks

| Check | Independently verified result |
| --- | --- |
| Assistant-created echo | Real Azure `gpt-4.1` graph creation, exact echo `E2E_IF_ECHO_7961091B`, persisted edit, clone execution and credential-free export/import passed. Source/clone IDs were `661e287c-b958-47c5-a7a3-ad155148f048` / `4ba41883-3fe2-46cc-adfb-eeae6c90d7e4`. Exporting an existing owned ID intentionally upserted; cloning required clearing the ID. |
| Agent tools | Flow `12c6d9de-0712-4be3-9b5a-ff1167487ceb` persisted six nodes/five edges with Azure `gpt-4.1`. Calculator returned exactly `391`; Current Date returned `2026-12-11`; URL `FETCH CONTENT` returned `Example Domain` from `https://example.com/` only. |
| A2A handoff | Specialist `8098a24b-a8dd-44c5-8ad2-a1630c49421b` and caller `e13431ce-456a-42b5-aa6e-05bdeeaa89ec` persisted the Internal A2A connection. Playground executed `SEND TO AGENT` and returned `SPECIALIST_7961091B\|E2E_IF_HANDOFF_7961091B`, but the caller added an explanatory sentence despite "return only". The handoff passed; strict output-instruction fidelity did **not**. |
| Authenticated A2A HTTP run | Generated API key `6149e488-1f90-4a55-85b9-2ad84be0977f` ran the caller through `/api/v1/run/{flow_id}` with HTTP 200 and exact `SPECIALIST_7961091B\|E2E_IF_HTTP_7961091B`; no error/fallback text appeared. |
| RAG ingestion/retrieval | Owned disposable 694-byte PDF passed local `pypdf` round-trip. SQLite KB `1ad679e0-86e7-459b-b623-7d522eeb9c45` completed job `401ec0c6-a1cd-4281-b4f0-5b3700192c02` with one chunk. Flow `2a84e059-dbb7-426f-a084-bf10a4a5da47` used Azure `text-embedding-3-small` and `gpt-4.1`; authenticated execution returned HTTP 200 and exact `SAPPHIRE-LANTERN-47291`, with no `NOT_FOUND`, fallback or error. |
| RAG round trip | Source export passed a six-node/six-edge and credential-value audit. Clone `eb0f3106-2700-4179-8603-52e3e9e0f0aa` was imported with a cleared ID and cleared KB binding, rebound only to the owned KB, and returned the exact token again with HTTP 200. |

Share → API access displayed working v1/v2 examples, the flow-specific v1 run
URL and placeholder—not disclosed—key material. This verifies authenticated
HTTP access, **not** the separate provider-deployment wizard.

### Open defects and external-integration limits

1. **Knowledge selector defect:** Knowledge refresh showed "Error while
   updating the Component" and `No options found`. After Update, the saved KB
   value remained but `options=[]` and the selector offered no KB choices. This
   is a UI/component-discovery failure, separate from the successful independent
   retrieval executions above.
2. **Deployment unavailable in this live image:** authenticated
   `GET /api/v1/deployments` and `/api/v1/deployments/providers` returned 404;
   direct `/deployments` navigation redirected to `/flows`. No provider deploy
   was claimed. Local deployment UI/tests do not prove this backend exposes it.
3. **Gmail discovery blocked:** the disposable Get Profile-only flow used an
   encrypted temporary credential variable. Component update returned HTTP 400
   wrapping Composio **401 Invalid API key** (request IDs and key fragments are
   deliberately omitted here). No Gmail profile read, message access, send,
   delete or modification occurred; no successful Composio action is claimed.
   **Follow-up key-type verification:** the subsequently supplied `ck_...`
   credential failed the component's Platform SDK tool-metadata call with 401 /
   `APIKey_InvalidAPIKey`, but Composio Connect MCP `initialize` accepted the same
   credential with HTTP 200 using `x-consumer-api-key`. This proves a
   consumer-key/Platform-key mismatch, not a revoked or truncated key. The
   component requires a **Platform Project API key** supplied through
   `COMPOSIO_API_KEY` / `x-api-key`; no Gmail tool was invoked in either probe.
4. **Sheets and GitHub not tested:** no approved disposable spreadsheet ID/range
   was available for a direct Sheets read. GitHub OAuth was not initiated and no
   GitHub connection was created. No Sheet/repository write, external send or
   upload was executed.
5. **Old-version comparison remains blocked:** the signed sanitized `v1.0.3`
   SAP export and old-version deployment credentials/artifacts were unavailable.
   Import/render/export checks are not substituted for old-version execution.
6. Reusable headed Playwright authentication remained unresolved after a
   9.1-minute WorkOS wait; the manual authenticated browser session was used.

### Six supplied compatibility copies on live dev

Every copy was rendered and exported with **Save with my API keys off**. No
supplied external-action flow was executed. Model/action selections matched the
sanitized import in every final comparison.

| Copy | Nodes | Saved/imported edges → exported edges | Result |
| --- | ---: | ---: | --- |
| 01 Data Operations | 3 → 3 | 2 → 2 | Pass |
| 02 Invoice Handler | 7 → 7 | 7 → 6 | **Fail:** Formatter → GoogleSheets edge was removed during render/autosave and the final saved API graph also had six edges. Action disabled; never executed. |
| 03 SAP | 20 → 20 | 21 → 20 | **Fail export fidelity:** UI export omitted File → MaterialInputParser. A final independent direct GET before deletion still returned the saved 21-edge graph, so this is not recorded as a 21→20 saved-data loss in this run. |
| 04 API request | 3 → 3 | 2 → 2 | Pass; never executed. |
| 05 Webhook | 4 → 4 | 2 → 2 | Pass; never executed. |
| 06 WhatsApp | 22 → 22 | 18 → 18 | Pass after sanitizing only the owned copy; never executed. |

The audit initially treated `doc_key` document identifiers and placeholder
header examples as possible secrets; those false positives were corrected. It
then found three genuine pre-existing `Bearer ...` literals nested in generic
headers in supplied copy 06, which the first sensitive-field scrub had missed.
Those values were scrubbed only from the disposable remote flow and derived
artifacts, never reproduced, and the credential-free UI export was repeated.
All six final exports passed the credential audit. Original supplied files were
not modified. Results:
`/tmp/opencode/intugle-flow-compat-export-audit.json` and
`/tmp/opencode/intugle-flow-compat-live-exports/`.

### Cleanup verification

- Deleted exactly **14 owned flows**, **one KB**, **four API keys**, and **one
  temporary credential variable**. Flow/key/KB deletions returned 200 and the
  variable deletion returned 204. Every flow GET and the KB GET subsequently
  returned 404; key/variable list verification found zero remaining owned items.
  These endpoints do not support single-key/single-variable GET (405), so those
  405 responses are not treated as deletion failures.
- KB API deletion initially left `1/vectors.sqlite3` inside the exact owned UUID
  directory under `/app/vector-store/knowledge_bases/sqlite/<verified-owner>/`.
  Removed only directory `1ad679e0-86e7-459b-b623-7d522eeb9c45` in backend pod
  `langflow-service-0`; repeated name/UUID searches found no residual E2E path.
  No parent or original KB directory was removed.
- The post-cleanup flow list exactly matched the **13 protected flows** captured
  immediately before deletion, including `Custom test`, `New Flow`, the original
  SAP/Invoice/Data Operations resources and `Multi Agent Flow`. Original KB
  `test` remained with **659 chunks**. `NewDocument` and its storage were not
  accessed for mutation.
- Earlier browser `fetch` DELETE attempts raised
  `TypeError: Cannot set properties of undefined (setting 'Accept-Language')`.
  Exact-ID same-origin `XMLHttpRequest` deletes worked around that browser/app
  interceptor without changing application source or weakening authorization.
- Resource ledger: `/tmp/opencode/intugle-flow-resource-ledger-7961091b.json`.
  Protected inventory:
  `/tmp/opencode/intugle-flow-protected-inventory-before-cleanup-7961091b.json`.
