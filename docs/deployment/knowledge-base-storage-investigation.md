# Read-only investigation: NewDocument storage upgrade

## Conclusion

The current failure is **not an identified fork regression**.
The discovery, automatic-upgrade and migration implementation matches upstream
**v1.13.5**, commit `9988cd26c369ba4522174c670e7a0edaaa9cf393`.

Three separate problems must not be conflated:

1. **Discovery path mismatch:** the coordinator scans
   `/app/vector-store/knowledge_bases`, but the retained legacy directory is
   `/app/data/langflow/knowledge_bases/workos-bb94764198b9/NewDocument`.
   No matching legacy source exists in the configured scanner root.
   This is why the active ledger reports **`legacy_source_missing` at discovery**.
2. **Unusable legacy artifact:** the retained directory has a **zero-byte**
   `chroma.sqlite3`, a **512-byte** journal, and a **346-byte** zero-count sidecar
   identifying a different KB. There are no HNSW segment/index files in that
   directory. Its owner's upload directory contains only `metadata_columns.csv`,
   not the PDF. Cached database counts cannot restore document text or vectors.
3. **Upstream automatic-migration limitation:** even if a valid source were
   discoverable, `check_local_upgrade()` rejects Kubernetes through
   `KUBERNETES_SERVICE_HOST` with **`single_host_required`**. One pod and one worker
   do not bypass this explicit restriction. Azure Files/NFS are also outside
   the supported local-filesystem set for automatic migration.

No KB/PVC contents, database records, configuration, migration fence or
production workload was changed during this investigation. No retry was run.

## Exact runtime evidence

Read-only SQL resolved the **KB owner**, not the current signed-in administrator:

| Field | Value |
| --- | --- |
| KB / name | `a8368ca3-bd53-4632-8244-9cdb5a649695` / `NewDocument` |
| Owner | `78cf74db-41cf-4d34-897e-9f5d812ec8f4` |
| Owner's current username | `workos-bb94764198b9` |
| Owner created | `2026-08-07T14:45:36.721003Z` |
| KB created | `2026-08-20T07:31:27.350969Z` |
| Routing | `chroma`, generation `1`, `needs_attention` |
| Active migration | `846a8500-cbc6-4970-aa76-820cbd0ee881` |
| Error / source | `legacy_source_missing`; `source_identity` and fingerprint are null |
| Attempts observed | `9` |
| Cached counts | `222` chunks / `36,963` words / `210,394` characters |
| Original embedding selection | Azure AI Foundry / `text-embedding-3-small` |
| Sidecar's ID | `b9fc02ce-229b-4743-98b8-6406bbad904e`, zero chunks/words/characters |

The sidecar's different ID does not corroborate this KB. It is **not by itself**
proof that name-based attribution would fail: the upstream resolver can fall
back to owner/name evidence when no stronger claim applies. Here the current
root contains no legacy directory at all, so discovery fails earlier.
There is no evidence that renaming the owner is the cause of this particular
missing-source error.
The cause and date of the original zero-byte store are **not established** by
the retained logs. Do not attribute that historical loss to the current
migration, Azure Files alone, or an owner rename without further evidence.

Current backend:

- Namespace/pod: `langflow/langflow-service-0`.
- `langflow-base` and `lfx`: **1.13.5**.
- Image observed on this investigation:
  `ontolitedevindiasouth.azurecr.io/intugle-flow-backend@sha256:655bc4e1c2d29b062c097d3ccf2f68f748d6aef33c951cf7f20d5b5649ff46d4`.
  This is newer than the image recorded in the earlier remediation handoff.
- One replica, `LANGFLOW_WORKERS=1`, UID/GID **1000/1000**, `fsGroup=1000`.
- `HOME=/tmp`, `LANGFLOW_CONFIG_DIR=/app/data/langflow`,
  `LANGFLOW_KNOWLEDGE_BASES_DIR=/app/vector-store/knowledge_bases`.

| Volume | Mount | Claim / original identity | Filesystem / access |
| --- | --- | --- | --- |
| Retained data | `/app/data` | `langflow-service-shared-storage`, UID `9756bd25-b193-4299-b18e-03b64cb3adf5`; PV `pvc-9756bd25-b193-4299-b18e-03b64cb3adf5` | Azure Files `file.csi.azure.com`, `cifs`, RWX |
| New vectors | `/app/vector-store` | `langflow-vector-storage`, UID `42e9aa47-4ee7-4034-8b86-cf5db540ec38` | Azure Disk `disk.csi.azure.com`, `ext4`, RWO |
| Home/temp | `/tmp` | Kubernetes `emptyDir` | Observed `ext4`, but **ephemeral** |

The before-remediation workload snapshots and current pod retain the same
`langflow-service-shared-storage` claim at `/app/data`; there is no evidence the
old data volume was replaced. The new Azure Disk is a separate target, not a
copy of that legacy directory.

Before the explicit vector-root setting, the source default
`~/.langflow/knowledge_bases` expanded under `HOME=/tmp`, also not the retained
`/app/data/langflow/knowledge_bases` directory. Changing HOME/configured root
changes discovery; `CONFIG_DIR` is not automatically searched as an alternate.

Legacy files are UID **0**, GID **1000**, mode **0777** under Azure Files.
The backend could list/read them; current logs contain no storage permission
exception. These permissive modes need security review, but are not evidence
of an access-denied cause. A chmod or username change would not recover vectors.

## Complete implementation trace

Line references are to the current fork's unchanged upstream v1.13.5 code:

| Stage | Source / behavior |
| --- | --- |
| Root selection | `services/knowledge_base_storage/runtime.py:227-233`: only `settings.knowledge_bases_dir`, expanded/resolved. Default is in `src/lfx/src/lfx/services/settings/groups/paths.py:13`. |
| Directory scan | `services/knowledge_base_storage/legacy_sources.py:293-343`: scan `<folder>/<name>` under that root; skip internal migration/SQLite stores; do not follow owner/source symlinks; read the sidecar. File existence alone is not vector validation. |
| Owner/ledger evidence | `services/knowledge_base_storage/coordinator.py:256-288`: read `User.id/username/create_at`, KB owner/name/state/counts and ledger source identities, then attribute directories. |
| Naming/identity mapping | `services/knowledge_base_storage/legacy_sources.py:228-274`: ledger claims, known sidecar KB IDs, then current/former-owner folder and matching name; conflicting ownership is fenced. |
| Missing/ambiguous source | `legacy_sources.py:149-175`: no candidate raises `LegacySourceUnresolvedError("legacy_source_missing", ...)`; multiple/contested candidates raise `legacy_source_ambiguous`. |
| Public hint | `api/v1/knowledge_base_storage.py:30-61`: generic rename/move guidance. It is not proof that a particular owner was renamed, nor that an empty directory is a valid source. |
| Retry/fence initialization | `coordinator.py:95-141`: create/resume a ledger, increment attempts, mark migrating; on error persist `needs_attention` without publishing a partial target. **Do not invoke this for diagnostics.** |
| Source before prerequisites | `coordinator.py:377-393`: locate source first, then check receipt/local-upgrade prerequisites. Thus the missing-root error masks the later Kubernetes restriction. |
| Single-host/filesystem gate | `services/knowledge_base_storage/automatic.py:57-88`: one worker, no Kubernetes/ECS/Nomad marker, no old workers, supported local filesystem. CIFS/NFS are not allowed. |
| Snapshot and source stability | `coordinator.py:393-442`: check tombstones/symlinks, fingerprint, preserve routing, copy a pristine snapshot, then export. Zero cached chunks have a narrowly defined empty-source case; **222 cached chunks do not qualify**. |
| Native Chroma reader | `src/lfx/src/lfx/base/knowledge_bases/migration/legacy_reader.py:143-181`: copy SQLite/journal/WAL privately and recover only the copy; open read-only for export. |
| Legacy vector validation | `legacy_reader.py:184-357`: require native tables, one collection and supported vector/metadata segments; read HNSW/checkpoints, replay queue, validate dimensions/metric/ID agreement and document text. A zero-byte DB lacks the required tables. |
| Qualified import | `src/lfx/src/lfx/base/knowledge_bases/migration/importer.py:101-181`: require matching source/manifest, import native IDs/precomputed vectors, verify every destination batch/count, dimensions/metric/model, integrity and durable completion. No embedding API call substitutes for missing vectors. |
| Target naming | `src/lfx/src/lfx/base/knowledge_bases/backends/sqlite.py:117-141`: `<root>/sqlite/<owner UUID>/<KB UUID>/<generation>/vectors.sqlite3`, not a mutable username/name path. |
| Activation | `coordinator.py:443-488` and `145-187`: unpublished generation, source fingerprint recheck, owner/generation/state compare-and-swap, manifest/integrity check, then Ready. |
| Failure classification | `coordinator.py:495-515`: distinguish missing source, single-host/local-filesystem requirements, reader limits, protocol validation and routing changes. |

Backend service paths above are relative to
`src/backend/base/langflow/`.

The managed receipt path additionally requires a **SQLite application database**
(`coordinator.py:384-390`). This deployment uses PostgreSQL. Do not pass a
fabricated receipt, clear orchestration environment variables, stamp a ledger
or disable validation to force this deployment through the automatic path.

## Upstream provenance

The following relevant upstream changes are identifiable:

- [`#15509`](https://github.com/langflow-ai/langflow/pull/15509),
  commit `7aa8bc9798`: replace local Chroma knowledge bases with SQLite.
- [`#15683`](https://github.com/langflow-ai/langflow/pull/15683),
  commit `c8b7a864a7`: find legacy directories by evidence rather than only the
  owner's current username.
- [`#15684`](https://github.com/langflow-ai/langflow/pull/15684),
  commit `de727fb8f4`: handle dot-prefixed legacy usernames in data-subject erasure.
- [`#15681`](https://github.com/langflow-ai/langflow/pull/15681),
  commit `6338d19f7b`: retire completed application upgrade backups.
- [`#15737`](https://github.com/langflow-ai/langflow/pull/15737),
  commit `66367ddb1a`: retire the separate Chroma migration helper.
- [`#16255`](https://github.com/langflow-ai/langflow/pull/16255),
  commit `2c403778d8`: integrate administrator upgrade reports/repairs.

Fresh upstream `main` is **1.14.0**; it is not the matching release baseline.
Comparison against **v1.13.5** found no differences in the storage services,
migration package or SQLite backend. No storage code change is justified by
the evidence collected here.

## Kubernetes configuration and safe recovery

### Configuration assessment

- Keep the supported persistent Azure Disk target and one-worker/RWO topology.
  Do not revert new SQLite storage to `/tmp`, Azure Files or NFS.
- The legacy source needs a deliberate, proven mapping into a reviewed recovery
  environment. The current implementation has no separate
  `LANGFLOW_LEGACY_KNOWLEDGE_BASES_DIR` setting and does not search both mounts.
- **Do not simply point the vector root at the old CIFS share** or copy the
  empty directory into the active root and retry. Neither repairs the missing
  data nor removes the upstream single-host limitation.
- Repeated retries without a recovered source only increment the ledger and
  repeat discovery. No configuration-only change is sufficient for this store.

### Recovery procedure — future, separately approved work

1. Retain this KB's record, owner, embedding selection, ledger and source files.
   Preserve complete database/vector/key backups through an approved backup
   process. Never restore the earlier invalid `.partial` dump.
2. Find a **valid original native store** or its backup, including SQLite,
   journal/WAL and all vector-index files. The previously inspected
   **November 25 Azure Files snapshot is also zero bytes**, not a valid vector
   backup. Search older approved backups or obtain the original PDF.
3. If a native store exists, copy it into an **isolated local-filesystem
   rehearsal**, leaving the original untouched. Rehearse with the matching
   application DB/owner identity and released migration code on a real
   single host, outside Kubernetes, with other writers stopped. Do not fake
   these prerequisites by removing the orchestrator marker.
4. Validate native IDs, text/metadata, count, precomputed vectors,
   dimensions/metric/model identity, source fingerprints and completed target
   manifest/integrity. Reopening a native Chroma client on the original store
   can write to it; use the qualified reader's private-copy approach instead.
5. Plan a separately approved administrator maintenance/activation window for
   the durable target and PostgreSQL routing. Preserve the immutable owner/KB
   UUIDs and generation layout. Keep application writers stopped until the
   verified target and matching routing are available to the Kubernetes
   backend. This investigation does not run that procedure or prescribe a
   handwritten SQL activation.
6. If only the original PDF exists, label the operation **re-ingestion**, not
   preservation of missing original vectors. Rebuild in a separate reviewed
   target using the original Azure `text-embedding-3-small` selection and
   chunking configuration; verify the actual content before activation.
   Cached counts alone are insufficient validation.
7. Keep the store fenced if neither original source nor valid vectors can be
   recovered. Do not recreate/delete the KB, change its owner, rewrite the
   sidecar ID, detach it or mark it Ready as a shortcut.

## Read-only diagnostic

```shell
umask 077
uv run --no-sync python scripts/diagnostics/knowledge_base_storage.py \
  --namespace langflow \
  --kb-id a8368ca3-bd53-4632-8244-9cdb5a649695 \
  > /tmp/opencode/newdocument-readonly-diagnostic.json
```

The script uses fixed `kubectl get/exec` operations, explicit read-only SQL
transactions and standard-library filesystem inspection. It does not import
Langflow migration/settings services, instantiate Chroma, acquire migration
locks, create a target, alter permissions, or write to PVCs/database records.

It reports the resolved owner, current/config-derived candidate roots, PVC/PV
identity, driver/access mode, UID/GID, file sizes, sidecar identity and migration
prerequisites. SQLite inspection uses `mode=ro&immutable=1` to avoid WAL/SHM
creation. It does **not** reconcile a hot journal/WAL or certify a native store;
that requires a controlled private-copy validation later. Other historical
roots and large owner-folder inventories require additional approved review.
Keep the report private because it contains internal resource/user identifiers.

## Kubernetes logs and Composio checks

- Current backend log at **12:24:33Z** reports the target KB's
  `legacy_source_missing / phase=discovered / LegacySourceUnresolvedError`.
  Retained earlier log at **07:10:13Z** reports the same failure.
- Current containers have **zero restarts**. Previous-container log requests
  were unavailable; old rolled-out pod logs are not recoverable through
  `kubectl logs --previous`. Central log retention is needed for full history.
- Frontend logs contain six backend connection-refused/502 events between
  **12:20:55Z and 12:24:42Z**, around the backend rollout. There were no recent
  Kubernetes warning events in the reviewed set.
- Current Composio attempts for **AgentQL** and **Google Sheets** fail with
  **“Composio API Key is required.”** The tested user's Composio global-variable
  count is zero, and the saved AgentQL node has an empty API-key field.
- `composio` and `composio-langchain` **0.16.0** are installed; the missing key
  is not an identified SDK import failure. LLM/Vault credentials do not replace
  a Composio API key.
- Component source `composio_api.py:259-278` requires `self.api_key`;
  `:175-214` checks connected accounts and can initiate authorization if none is
  active. Do not call that authorization path as a read-only diagnostic.
- Provide a Composio project credential through approved secret storage/a
  credential variable and bind it to the component. Verify the intended
  `entity_id`/connected-account status. Only then can live read-only account/tool
  discovery be tested. OAuth confirmations and write actions require separate
  user approval; none were performed here.
- Raw current logs were retained privately under
  `/tmp/opencode/langflow-readonly-log-review-20261210T124348Z/`;
  the older backend capture is `/tmp/opencode/langflow-dev-check-GWghIi.log`.
  No raw logs or credentials are committed.

## Validation of the investigation artifacts

- **6 diagnostic tests passed:** missing roots are not created; zero-byte
  databases are not opened; SQLite files are unchanged with no WAL/SHM created;
  source symlinks are skipped; sidecar credential fields are not exposed;
  malformed path segments cannot escape the root.
- **14 existing Composio component tests passed:** cloud gating, rich input
  conversion and saved connection/action configuration hydration. These use
  fixtures/mocks, not real provider accounts, and are **not live connector
  certification**.
- The diagnostic ran successfully against dev using read-only SQL and reported
  **zero candidates** under the active root and **one candidate** under the
  retained config-derived root. Its private report is
  `/tmp/opencode/newdocument-readonly-diagnostic.json`.
- Ruff and whitespace checks passed. No migration implementation or runtime
  configuration was changed to obtain these results.

## Follow-up: supplied Google Sheets Composio credential

The user subsequently supplied `goolgesheets_api.key` outside the Git repository.
The credential was read privately and passed through stdin to a temporary
process in the dev backend pod. No value was printed, committed, or persisted
to a component/global variable/Kubernetes Secret.

Using the actual `ComposioGoogleSheetsAPIComponent` and SDK **0.16.0**:

- Authenticated connected-account listing **passed**.
- **One ACTIVE Google Sheets connection** exists for Entity ID **`default`**.
  No ACTIVE connection was found for the verified Intugle user UUID. These
  identities are not interchangeable; review multi-user isolation before
  binding the shared default account in a deployed flow.
- Toolkit schema retrieval and component action discovery **passed**:
  **58 actions** discovered.
- The supported auth modes include Composio-managed auth, OAuth2 and S2S OAuth2.
- No OAuth connection was initiated and no tool action or sheet write was run.
- A real cell/metadata read remains **pending a spreadsheet ID/URL and intended
  tab/range**. `GOOGLESHEETS_GET_SPREADSHEET_INFO` describes its ID as required
  despite omitting it from the schema's required list; it was not invoked
  without a target. The ambiguous Drive-change-monitor action was also not run.

This resolves the credential-validity question, not end-to-end Google Sheets
execution or persistent setup of the previously empty component. Sanitized
results are outside Git at
`/tmp/opencode/google-sheets-component-test-20261210.json`.

## Browser verification and additional Composio apps

The user then requested browser execution and testing other apps. Testing used
disposable dev flows and temporary **encrypted Credential variables**, loaded
privately from the supplied file. Saved nodes referenced variable names rather
than embedding the raw key. No existing flow or KB record was changed.

### Google Sheets browser result

- Added the actual **Composio GoogleSheets** component through the sidebar,
  selected the temporary credential using the Global Variables picker, and
  verified the **validated OAuth connection** and **58-action** selector.
- Selected the read-only **Search Spreadsheets** action, a unique test-name
  query and a one-result limit. No spreadsheet IDs/cell contents were needed,
  and no sheet was created or edited.
- The browser's workflow request returned HTTP **200**, but its event stream
  contained **`RUN_ERROR`**. Google's actual result was **403 /
  `ACCESS_TOKEN_SCOPE_INSUFFICIENT` / `PERMISSION_DENIED`** for
  `drive.googleapis.com` → `google.apps.drive.v3.DriveFiles.List`.
- Thus Composio authentication/discovery works, but this connected account lacks
  the Drive permission needed by Search Spreadsheets. Do not count transport
  HTTP 200 or an ACTIVE account status as successful action execution.
- A separately approved OAuth consent/reconnection with the required Drive
  read scope is needed for that action. A direct Sheets/cell read is a separate
  test requiring the intended spreadsheet ID/URL and range; it was not run.

### Gmail browser result

- Scoped connected-account inventory found **one ACTIVE Gmail**, **one EXPIRED
  Gmail**, and **one ACTIVE Google Sheets** account for Entity ID `default`;
  no other app connections existed for the checked default/verified identities.
  The expired connection was not deleted or modified.
- Added the actual **Composio Gmail** component through the sidebar, bound a
  temporary encrypted credential, and validated its existing OAuth connection.
- Selected **Get Profile** and ran the component through the UI. It completed
  in approximately **two seconds**, returned HTTP **200**, emitted
  `RUN_FINISHED` without `RUN_ERROR`, and enabled **Inspect output**.
- Profile fields `emailAddress`, `messagesTotal` and `threadsTotal` were present.
  Their private values were not printed or included in this report.
  No email was sent, deleted, labelled, or modified.

### Cleanup and further app credentials

- Removed both test flows and both encrypted credential variables through the
  application APIs. Flow absence and credential-list absence were verified;
  original flow IDs were retained.
- No Composio/OAuth account or Kubernetes Secret was created, disconnected,
  rotated or changed. The key was not committed or printed.
- Opened the official Composio dashboard for further connections; it requires
  **the user's sign-in**. Sign-in, MFA and OAuth consent are user-controlled.
  No browser-session tokens or credentials from other users/sites were extracted.
- Additional apps need approved OAuth/API-key setup for the intended account
  and a selected read-only test. Existing active Gmail needed no new credential.
- Sanitized browser results:
  `/tmp/opencode/composio-browser-test-results-20261210.json`.
