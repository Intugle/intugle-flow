# Database migration and manual intervention record

## What actually happened

| Item | Recorded state |
| --- | --- |
| Application database | Dev Langflow PostgreSQL, workload `langflow/langflow-postgresql` |
| Previously observed head | `d19e7b3c5a42` |
| Current database and deployed-image head | **`b7c9d1e3f508`** |
| Mechanism | Supported **Alembic migrations during backend startup**, using PostgreSQL transactional migration execution |
| Handwritten SQL DDL | **None recorded in this remediation**; no manual CREATE/ALTER or migration-head stamping |
| Vector recovery | Separate from SQL schema migration; NewDocument remains fenced and unrecovered |

Do not describe the resource patch, administrator API call, flow API repair or
Vault Secret reconciliation as manual SQL schema migrations.
The applied schema includes Memory, trace/span, A2A, encrypted MCP configuration
and the `knowledge_base_storage_migration` ledger.

Migration source:
`src/backend/base/langflow/alembic/versions/`.
The following is the **64-revision source-ancestry difference** between the
observed old head and current head, including merge revisions. It is sorted by
revision identifier for lookup, **not execution order**, and is not a separate
per-revision execution audit. Alembic determines the dependency order.

| Revision | Source migration purpose |
| --- | --- |
| `1d28fd31a982` | Case-insensitive username uniqueness. |
| `27727fccba3e` | Audit-events timeline index. |
| `386662af02e9` | Pin legacy remote KB storage names. |
| `3c1f5a90d2e7` | Merge flow-version token and connection heads. |
| `439697865628` | Flow version token and last-modified attribution. |
| `4e7a2b9c1d05` | Merge version token and personal default projects. |
| `6db8617a3585` | Data-subject request table. |
| `7c8e9f0a1b2d` | SSO configuration invariant checks. |
| `8d9e0f1a2b3c` | Rolling-compatible SSO schema expansion. |
| `9b6b6666bd71` | Merge flow-version token into release heads. |
| `9d7e2a6c4b81` | Merge release 1.12.3 and 1.13.0 heads. |
| `a1b2c9d3e4f5` | Message-history read indexes. |
| `a3f8b1c9d7e2` | Policy-bundle blocked model keys. |
| `a6b8c0d2e4f7` | Native user session versions. |
| `a6c4e2f8b1d3` | Authorization-audit actor identity. |
| `a6d8e0f2b4c7` | Merge background metrics, retirement and project replacement. |
| `a7c2e94d1f36` | Transaction user/session run attribution. |
| `a7c9e4b681f2` | Trigger source-version retention. |
| `a7d8e9f0b1c2` | Durable connection OAuth consent bindings. |
| `b3f7c2a91d48` | Job status/timestamp index for background metrics. |
| `b4c7d2e8f1a3` | Policy-bundle integration governance. |
| `b4e8d2f1c9a3` | Merge transaction attribution and audit heads. |
| `b5d8e2a4c617` | Merge retirement and atomic project replacement. |
| `b6e2d4f8a901` | Merge trigger source versions and personal projects. |
| `b7c4e1a9d3f2` | Trigger entities, event ledger and leases. |
| `b7c9d1e3f508` | Explicit flow revocations for anonymous compatibility grants. |
| `b7d5f9a3c2e4` | Synchronize flow workspace IDs from projects. |
| `b8e1d4f6a2c9` | Team-membership grant provenance. |
| `b8e1f3a5c709` | Retain background-job metric totals. |
| `c3e1d5a7f902` | User retirement timestamp. |
| `c4d8e2f6a1b7` | Message session-list index. |
| `c5a8e2f7d9b1` | Merge trigger and integration heads. |
| `c6d8e0f2a4b7` | SSO identity display details. |
| `c7e9b2d4f6a8` | Merge job metrics and personal default projects. |
| `c91d2e3f4a50` | Fence legacy stores; persist resumable storage upgrades. |
| `c9f2e5a7b1d4` | Normalize legacy administration permissions. |
| `cp01a2b3c4d5` | Role-assignment grant provenance. |
| `cp02a2b3c4d5` | Backfill manual role-grant sources. |
| `cp03a2b3c4d5` | Allow skipped authorization-audit outcomes. |
| `d2f6a8c1e9b4` | Merge 1.12.2 history and 1.13.0 governance heads. |
| `d42f18a9b760` | Storage-retirement evidence and pending Memory purges. |
| `d4a7c9e1b2f6` | Component/template catalogue policy rules. |
| `d4f1a6c8e2b7` | Per-resource authorization access exceptions. |
| `d6f8a0c2e4b9` | Merge background metrics and release merge heads. |
| `d7e9f1a3b5c8` | Environment-managed variable origin. |
| `d7f1b5c9a203` | Trigger cleanup outbox. |
| `d8f2c3a4b5e6` | Mark personal default projects. |
| `df1410b1eefa` | Append-only audit events. |
| `e2c4a6f8b0d3` | Merge job metrics and release heads. |
| `e4f6a8b2c1d3` | Completed OAuth registration state. |
| `e5a7c9b1d3f2` | Flow-version retention flag. |
| `e6f9a2b4c8d1` | Merge trigger ledger and release heads. |
| `e8c2a6f4b709` | Merge trigger cleanup and flow versions. |
| `e8f0a2c4d6b9` | Merge environment-variable and administration heads. |
| `e8f1a2b3c4d5` | Install-wide model-provider policy store. |
| `e9f2a3b4c5d6` | Multiple SSO identities and connection/protocol contracts. |
| `f0a1b2c3d4e5` | Merge SSO and catalogue policy heads. |
| `f194a1b2c3d4` | Durable atomic project replacement receipts (`t194_atomic_project_replacement.py`). |
| `f2a7c9e4b681` | Timezone-aware datetime storage. |
| `f3a9c1d7b025` | Merge audit and storage heads. |
| `f3b6a9d2e4c1` | Connections and encrypted credential tables. |
| `f5a7b9c2d4e6` | Refresh sessions and revocations. |
| `f7a9c2d4e6b8` | Immutable shared provider/catalogue policy bundles. |
| `f9d3b7a5c201` | Bound trigger-cleanup credential retention. |

## Manual operator actions, not handwritten SQL migrations

1. Read-only SQL verified the Alembic head, required tables, resource ownership,
   migration state and preserved flow IDs.
2. Increased PostgreSQL resources after an OOM during a dump; controlled
   StatefulSet rollout succeeded.
3. Retained a scoped NewDocument record backup and produced a valid full
   custom-format database dump after the resource increase.
4. Tested that dump in an isolated PostgreSQL 18 container without connecting
   it to dev or exposing ports.
5. Promoted one explicitly approved user through the **application user API**,
   not direct SQL UPDATE; the API's audit/authorization behavior was retained.
6. Restored one flow connection through the **application flow API** using its
   current handle shape, without changing nodes.

The storage ledger's `needs_attention / legacy_source_missing` fence was not
manually cleared, and cached counts were not reinterpreted as recovered vectors.

## Backup validity and restore evidence

| Artifact outside Git | Status |
| --- | --- |
| `langflow-before.dump.partial` | **Invalid**: dump was terminated by OOM (exit 137); never restore it. |
| `newdocument-before.json` | Valid scoped record backup; not source text or vector data. |
| `langflow-after-memory-increase.dump` | Successful custom-format dump, **25,925,210 bytes**. |
| Isolated restore result | PostgreSQL **18**, head `b7c9d1e3f508`, **119 flows / 1 knowledge base**; original NewDocument identity/owner/fence retained. |

Restore used `pg_restore --exit-on-error --no-owner --no-privileges`.
It verifies schema/data restoration, **not original role/grant restoration or
vector recovery**. The network-isolated temporary container was removed.
Protect and durably retain the database, original vectors and matching key
together; operator `/tmp/opencode` files are not permanent DR storage.

## Read-only SQL verification for staging

Run through an approved authenticated PostgreSQL session; never print passwords:

```sql
SELECT version_num FROM alembic_version;

SELECT to_regclass('public.knowledge_base_storage_migration'),
       to_regclass('public.memory_base'),
       to_regclass('public.memory_base_session'),
       to_regclass('public.trace'),
       to_regclass('public.span'),
       to_regclass('public.mcp_server');

SELECT id, name, user_id, backend_type, storage_state, active_migration_id
FROM knowledge_base
WHERE storage_state <> 'ready';
```

Use the release backend's supported migration path for the actual upgrade.
Do not run CREATE/ALTER manually, stamp the expected head, delete fenced rows,
or downgrade a populated database merely to make a verification query pass.
