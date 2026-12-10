# Dev remediation, release and staging handoff

## Scope and current state

As of **2026-12-10**, dev runs Intugle Flow **1.13.5** in Kubernetes namespace
`langflow`, behind `https://flow-dev.intugle.ai`. The entry application is
`https://dev.intugle.ai`; its gateway is `dev/dev-gateway`.
The previous upstream/customization upgrade was merged in
[PR #10](https://github.com/Intugle/intugle-flow/pull/10).

Dev is healthy, but this record is **not unconditional release approval**:
`NewDocument` recovery, SAP export preservation, image vulnerabilities and a
combined-suite loading failure remain open. The user will create the release
after reviewing this PR. No release tag or staging deployment was created.

Supporting records:
[models](dev-model-credentials.md),
[database](database-migration-record.md),
[Vault](vault-credential-migration.md),
[chronological evidence](../e2e-upgrade-issues.md).

## Images and source deployment distinction

| Artifact | Verified dev state |
| --- | --- |
| Backend image | `ontolitedevindiasouth.azurecr.io/intugle-flow-backend` |
| Backend index digest | `sha256:2fed301758b769a8b811630525b0ed9993244763ee9c1f8ae729cb574cef7ec0` |
| Backend AMD64 manifest | `sha256:73a93cbde7fad74fb8cbba246c346df62caf178f2827b673852cd83e29e463e8` |
| Frontend digest | `sha256:e7c31a9a9c75dd0c63a29fd105722ab85416ddd75221e827a0984bb2d4cca64e` |
| Backend/LFX version | `1.13.5` |
| Provider distributions | All **29 unique standalone bundles** retained |

Backend build changes export the frozen runtime dependency profile, cache
third-party installation independently of local source, retain every provider,
and preserve the patched-lxml/non-root/runtime behavior. The host-networked,
AMD64-only build took **6m44s**, with local image size **2,777,760,475 bytes**.
The published backend was separately checked for the expected package versions.

The MCP-listing and frontend handle-preservation fixes in this PR are **not yet
in the deployed images above**. Rebuild both images from the merged release
commit before promoting them to staging; do not merely retag the current dev
images as containing those fixes. No version bump is prescribed here.

## Applied Kubernetes changes

### Persistent vectors

- Created `langflow/langflow-vector-storage`, **20 GiB / ReadWriteOnce /
  managed-csi**, mounted at `/app/vector-store`.
- Set `LANGFLOW_KNOWLEDGE_BASES_DIR=/app/vector-store/knowledge_bases`.
- SQLite vectors no longer use ephemeral `/tmp` or Azure Files SMB.
- One backend worker remains configured. Do not scale an RWO/local-SQLite
  deployment blindly to multiple replicas; choose a supported shared backend
  before changing that topology.

### Signing/encryption key

- Preserved the exact pre-existing key in Secret
  `langflow/langflow-signing-key`; no key rotation occurred.
- Mounted it read-only at `/run/langflow-signing-key`, with effective mode
  **0440** and GID **1000**.
- After comparing the Secret, raw file and protected backup byte-for-byte,
  atomically replaced only `/app/data/langflow/secret_key` with a symlink to
  `/run/langflow-signing-key/secret_key`.
- Removed the `LANGFLOW_SECRET_KEY` environment entry so startup reads the
  preserved file instead of trying to write over a read-only mount.
- Key and symlink continuity passed after pod replacement.
- Historical Azure Files snapshots and protected backups still contain the old
  key. They were retained; their access controls remain important.

### PostgreSQL resources

The original **192 MiB** limit caused an OOM during the first full dump.
Set memory limit **1 GiB**, memory request **256 MiB**, CPU limit **500m**.
The existing CPU request **100m** and ephemeral-storage resources were retained.
Controlled rollout and the subsequent full backup succeeded.
This was a resource change, not a SQL schema migration.

### HTTPS and proxy trust

- Patched only the `flow-dev.intugle.ai` server block in the gateway's
  **init-container configuration source**, across all three proxy locations.
  Do not edit only the generated nginx file: it will be replaced on restart.
- Canonical proxy headers:

  ```nginx
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Host $host;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Real-IP $remote_addr;
  ```

  Escape nginx `$` variables when embedding this block in the shell heredoc.
- Enabled `LANGFLOW_RATE_LIMIT_TRUST_PROXY=true`. Langflow's worker overrides
  Uvicorn's `FORWARDED_ALLOW_IPS`; the ineffective environment override was
  removed.
- Gateway rollout, `nginx -t`, canonical HTTPS redirects and an HTTPS A2A card
  passed. Spoofed client forwarded headers did not change the canonical redirect.
- Backend service is **ClusterIP**. The supported trust flag trusts all peers;
  a restrictive NetworkPolicy was not added or verified. Staging must validate
  that only trusted gateway traffic reaches the backend.

## Flags: changed versus retained

| Variable | Dev value/action | Purpose |
| --- | --- | --- |
| `LANGFLOW_KNOWLEDGE_BASES_DIR` | Added `/app/vector-store/knowledge_bases` | Persistent supported vector storage. |
| `LANGFLOW_RATE_LIMIT_TRUST_PROXY` | Added `true` | Correct HTTPS URL generation behind the gateway. |
| `LANGFLOW_AGENTIC_EXPERIENCE` | Explicitly set `true` | Enable the Assistant. |
| `LANGFLOW_ALLOW_CUSTOM_COMPONENTS` | Explicitly set `true` | Allow custom component code. |
| `LANGFLOW_CUSTOM_COMPONENT_ADMIN_ONLY` | Explicitly set `false` | Remove the dev-only administrator restriction. |
| `LANGFLOW_BLOCK_CODE_INTERPRETER_COMPONENTS` | Explicitly set `false` | Keep interpreter components available in dev. |
| `LANGFLOW_SECRET_KEY` | Removed environment entry | Read the preserved read-only key through the config path. |
| `FORWARDED_ALLOW_IPS` | Removed | Ineffective under the deployed Langflow worker. |
| Provider credential variables | Secret references added | Azure, Google and AWS; see the model inventory. |
| `LANGFLOW_AUTO_LOGIN` | Retained `false` | Authentication remains required. |
| `LANGFLOW_WORKERS` | Retained `1` | Current persistent-local-store topology. |
| `LANGFLOW_JOB_QUEUE_TYPE` | Retained Redis | Existing dev job queue. |
| `LANGFLOW_A2A_ENABLED` | Retained enabled | Existing A2A feature configuration. |

The four Assistant/custom-code flags were explicitly requested after explaining
their security impact. **All authenticated dev users can execute backend code
and potentially access mounted secrets/data.** This is not an admin allowlist,
and it must not become a staging default without separate approval.

## Administrator grant

The user explicitly approved **current account only**:

| Field | Value |
| --- | --- |
| Username | `workos-1b997aee6dc9` |
| User ID | `3e4f52d2-9b3d-4920-b619-1868b15c5742` |
| Granted role | Platform superuser (`is_superuser=true`) |
| Environment | Dev only |

Verified the signed-in identity was active and owned the requested flow.
Used the existing configured administrator to call the application's
`PATCH /api/v1/users/{id}` with **only** `{"is_superuser": true}`.
Browser `GET /api/v1/users/whoami` confirmed the grant. No other user or password
was changed; the temporary administrator session was logged out.

Do not repeat this UUID/role grant in staging: verify and approve staging
identities separately. Platform superusers have broad administration and
credential-management access.

## MCP, Assistant and saved-flow repair

- Under the old restriction, a single STDIO server made
  `GET /api/v2/mcp/servers?action_count=true` return 403 for the entire list.
  The source fix reports a per-server restriction and continues permitted HTTP
  discovery; it does not launch restricted processes or remove creation guards.
- With the requested current dev policy, discovery returned **200**:
  `intugle-flow-agentic` **19 tools**, `lf-starter_project` **8 tools**, no errors.
- The Assistant replied to **Hello** using Azure `gpt-4.1`.
- Requested **Multi Agent Flow**:
  `8cce1156-7f65-41d1-8579-0b855d04ee8a`,
  folder `c58ab077-5f5b-4b82-a71e-702e9efa2934`.
  Its owner/folder were correct; after the policy change the editor opened.
- Opening its old definition exposed a separate upgrade bug: Chat Output's
  handle changed `str` → `other` while still accepting Message, and autosave
  removed the last Agent → Chat Output connection.
- Restored **only** that missing connection through the flow API using the
  current handle format. The repair did not change nodes. All **six nodes /
  four edges** survived reopening the exact user URL.
- The frontend source fix now preserves this compatible handle transition while
  still rejecting incompatible, invalid and hidden connections.
- Existing Agent model selections were originally empty; UI hydration chose a
  default model. No provider selection or prompt was manually overwritten.
  The full user flow was **not executed**.

## Validation and known blockers

| Check | Result |
| --- | --- |
| Backend storage/owner/controller/build-export checks | **74 passed**. |
| Full frontend unit suite before the final source fixes | **761 suites / 8,246 tests passed**. |
| Combined feature E2Es | **13/14 passed**, one worker, no retries. |
| Isolated traced export/import rerun | **1/1 passed**; initial combined-run Share-loading timeout remains recorded. |
| Final MCP/project backend suites | **71 passed**. |
| Final connected frontend handle suites | **4 suites / 25 passed**; Biome passed. |
| Live Azure/Google Agent calls | Passed with tiny replies. |
| Live A2A | Canonical HTTPS card; two completed turns. |
| Live Memory | Azure embeddings, persisted chunks after pod replacement, SQLite integrity, semantic retrieval passed. |
| HTTP project MCP for a standard user | Initialize/notification/tools-list passed before the dev policy change. |
| Database backup restoration | Passed in an isolated PostgreSQL 18 container; see the database record. |
| Supplied exports | **5/6 passed**; SAP remains a blocker. |
| Image metadata vulnerability scan | **0 critical / 28 high / 8 medium / 27 low**; not a clean security gate. |

Preserved all **139** existing local flow IDs and the saved Support & Research
Hub demo. Dev user-created flows appearing during testing were retained.
Removed only recorded test flows, memories, keys, residual test SQLite stores
and the temporary restore container.

Outstanding:

1. **NewDocument** is fenced as `needs_attention / legacy_source_missing`.
   Its original ID/owner and cached 222 chunks/36,963 words remain. Current
   storage and the November 25 snapshot have a zero-byte Chroma database; neither
   has the PDF. Await the original PDF or a valid original vector backup.
   Do not invent content or mark it Ready based on cached counts.
2. **SAP** loses one File edge and changes three model selections locally.
   Dev API import preserved 20 nodes/21 edges/Azure selections, but its editor
   failed amid template-update 403 and refresh 401 errors under the earlier
   policy. It was not retested after the final policy change; no successful SAP
   dev export/execution is claimed.
3. **Image security**: 28 high findings include npm's bundled `tar`, Python
   `msgpack`, `semver`, `setuptools` and `urllib3`. Full analysis timed out;
   the successful metadata scan skipped native `.so`/`.so.*` analysis.
   The subsequent PR-branch push also reported **147 default-branch dependency
   findings: 12 critical / 53 high / 45 moderate / 37 low**. This GitHub notice
   is not a scan of this PR or the deployed image; review both inventories
   separately before release.
4. The combined-suite editor-loading timeout and full user-flow execution remain
   unverified after the final fixes.

## Release and staging sequence

1. Review/merge this PR. Decide and record acceptance or remediation of the
   blockers above before calling the release ready.
2. Create the release/tag at the reviewed commit. Build backend and frontend
   from that exact commit for **linux/amd64**, using host networking for the
   backend build. Keep all provider bundles; do not substitute the previous
   image digests as evidence of newly merged code.
3. Scan the newly built images and record immutable digests. Dependency fixes
   have not been made by this documentation PR merely because a scan completed.
4. Back up staging's database, original vectors, configuration and matching
   signing key. Confirm existing schema, identities, storage and proxy topology.
5. Provision staging-specific storage and provider credentials using the
   [Vault procedure](vault-credential-migration.md). Do not share dev/tenant
   credentials or overwrite staging's existing signing key.
6. Use the supported Alembic upgrade through the release backend. Verify one
   expected head and required tables; never create missing tables by hand or
   stamp a migration head to hide a failed upgrade.
7. Roll out target-reviewed configuration. Do not copy dev's permissive execution
   flags/admin UUID unchanged. Validate proxy boundaries and HTTPS.
8. Run standard-user and admin checks, real-provider Agent/Memory checks,
   persistence, MCP, A2A, traces and export/import against disposable fixtures.
   Retain all existing staging data and clean up only test-owned IDs.
9. Record the final release digests, test results, accepted risks and rollback
   owner. A passing schema migration is not legacy vector recovery.

## Rollback and retention

- Protected dev backups are outside Git under
  `/tmp/opencode/intugle-dev-remediation-2pzip2pn/`; the pointer file is
  `/tmp/opencode/intugle-dev-remediation-backup-path.txt`.
  They contain sensitive data and are not durable disaster-recovery storage.
  Copy required artifacts to approved encrypted backup storage before a release.
- Keep the complete database backup, original vector sources and matching key
  together. The failed `.partial` dump is **not restorable**.
- Restore only a reviewed target-specific workload/configuration snapshot.
  Do not blindly roll an old image onto a new schema or run a data-destructive
  Alembic downgrade. Rehearse compatibility or restore the matching backup
  into an isolated target before a production-like rollback.
- Keep `NewDocument` fenced and retain its original record/source through any
  rollback. Do not use cached chunk counts as recovery evidence.
