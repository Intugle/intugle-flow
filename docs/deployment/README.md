# Dev remediation and staging handoff

Recorded on **2026-12-10** for Intugle Flow **1.13.5**.

| Document | Contents |
| --- | --- |
| [Release and staging handoff](dev-remediation-staging-handoff.md) | Applied configuration, administrator grant, images, tests, release gates and rollback. |
| [Model and credential inventory](dev-model-credentials.md) | Validated models, all 38 shared catalogue entries, tenant boundaries and credential locations. |
| [Database migration record](database-migration-record.md) | Observed Alembic heads, 64 source-ancestry additions, manual interventions and backup restoration. |
| [Vault credential migration record](vault-credential-migration.md) | Correct dev Vault, KV v2 references, completed reconciliation and safe staging procedure. |
| [Read-only storage investigation](knowledge-base-storage-investigation.md) | Upstream comparison, exact NewDocument causes, current/previous logs, Composio blocker and diagnostic. |
| [Chronological issue log](../e2e-upgrade-issues.md) | Detailed investigation, test evidence, failures and cleanup. |

Sanitized Kubernetes artifacts:

- [Azure Disk vector PVC](dev-vector-storage.yaml): apply as a resource manifest.
- [Backend configuration](dev-backend-remediation.patch.yaml): strategic merge patch.
- [PostgreSQL resources](dev-postgresql-resources.patch.yaml): strategic merge patch.

**These patches target dev, not staging.** In particular, the backend patch
permits code execution for every authenticated dev user. Do not promote those
execution flags or dev credentials to staging without a separate approval.

No credential values, database dumps, Vault tokens, signing keys or user flow
exports belong in this directory or the PR.
