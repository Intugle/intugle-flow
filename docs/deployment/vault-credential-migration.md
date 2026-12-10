# Vault credential migration and staging procedure

## Completed dev work versus proposed migration

**No Vault data/schema migration was performed.** No Vault secret, mount,
policy, token, namespace or auto-unseal configuration was created or changed
by this remediation. This document records the completed credential
reconciliation and the procedure to follow when preparing staging.

| Item | Observed dev state |
| --- | --- |
| Correct namespace/pod | `vault/vault-autounseal-0` |
| Correct service | `vault-autounseal.vault.svc.cluster.local:8200` |
| Vault version | **1.21.2** |
| Health from Langflow pod | **200**, initialized, unsealed, active |
| Secret engine | **KV v2**, mount `dev/subscriptions/` |
| Reference database | `legoaidb.public.llm_models.cred_path` |
| Runtime provider destination | Kubernetes Secret `langflow/langflow-dev-model-credentials` |

The earlier `dev/dev-vault` **1.19.5 / sealed / 503** observation was a check
against a **different instance**. It was not a migration source and is not a
blocker for the correct dev Vault. The user reported Vault unsealed and
identified the correct namespace; unsealing was not performed by the agent.

## Actual credential reconciliation

1. Verified correct Vault health and supplied-token self-lookup without printing
   token values. The supplied token has **root** policy; it was used only for
   the authorized operator verification, never injected into Langflow.
2. Inspected mount metadata and shared-versus-tenant catalogue scope.
3. Read only selected **shared dev** references for rows
   **13, 14, 29, 43, 44 and 78**. No tenant credential was assigned to the
   shared application.
4. Resolved KV v2 reads using the mount-aware API layout:

   ```text
   logical reference: dev/subscriptions/<reference>
   API read:          /v1/dev/subscriptions/data/<reference>
   KV secret values:  response.data.data
   version metadata:  response.data.metadata
   ```

   If the stored reference already contains `data/`, do not add it twice.
   Do not confuse metadata responses with credential values.
5. Verified shared Azure/Google credentials matched deployed keys.
6. Found row 29's Vault **version 3** AWS credentials differed from earlier
   inline database values. Validated STS and a tiny Bedrock call in
   `ap-south-1` before making a change.
7. Privately backed up the existing provider Secret. Replaced **only**
   `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` with those validated values.
   Azure/Google values, AWS region and signing key were unchanged.
8. Restarted the backend so environment-based credentials refreshed; health,
   pod STS and signing-key continuity passed.
9. Retained protected backups outside Git; no values were printed or committed.

Rows 13/14/43/44/78 were read at **version 1**. Rows 44 and 78 resolve to
Azure `ada` embedding deployments, not the earlier inline configurations.
Both validated at 1536 dimensions. They were **not** substituted for
NewDocument's original Azure `text-embedding-3-small` selection.

This is **one-time operator reconciliation**, not automatic Vault synchronization.
No Vault agent injection, secret controller, workload token, Kubernetes auth
role or rotation workflow was added.

## Preparing staging

### 1. Establish the target and trust boundary

- Obtain the **staging** Vault service, namespace, mount, credential-reference
  database, Kubernetes namespace and approved administrator identities.
  They were not supplied or migrated during this work.
- Validate initialized/unsealed/active health from the staging backend network.
  Do not assume the dev service or `dev/subscriptions/` mount is correct there.
- Use approved TLS and CA verification for staging Vault access. Dev reachability
  was checked with cluster HTTP; that is not a staging TLS recommendation.
- Use a least-privilege operator/workload credential restricted to approved
  target paths. Never install the supplied root token as an application Secret.

### 2. Inventory and validate before copying

- Snapshot target catalogue references and classify shared versus tenant scope.
  Decide explicitly whether any reference/path needs changing.
- Compare required credential **versions and field names** privately. Do not
  overwrite newer target credentials with stale inline database configuration.
- Validate tiny completions/embeddings/STS against the **target resource**.
  Azure deployments on different resources cannot be enabled against one
  shared endpoint just because the model names match.
- Preserve the provider/model and embedding dimensions of existing vector stores.
  A model change requires a reviewed re-embedding procedure, not a Secret swap.
- Do not copy dev or tenant keys into shared staging as a shortcut.

### 3. Reconcile the approved runtime Secret

- Back up the current target Secret and workload specification into an approved
  encrypted, access-controlled location.
- Build a Secret update from only the approved validated fields; do not print
  decoded values or include them in manifests committed to Git.
- Update target `secretKeyRef` entries, then perform a controlled rollout.
  Environment-based Secret values do not refresh inside already-running pods.
- Check provider requests, ownership isolation, HTTPS, MCP, Assistant policy
  and data integrity after the rollout.
- Record target reference versions, changed field names, timestamp and results
  in the deployment change record, never the values.

### 4. Signing key and database consistency

- If upgrading an existing staging database, preserve **its existing
  signing/encryption key**. Do not overwrite it with the dev key.
- If restoring a different database snapshot into an isolated target, it needs
  the matching original key to decrypt that database's stored variables/MCP
  secrets. Move it only through an approved secret channel.
- Do not mix a restored dev database with an unrelated staging key or merge
  credential-bearing data into existing staging without an approved migration.
- Keep database/vector backups and their matching keys together for recovery.

### 5. Rollback and future automation

- Roll back only the reviewed runtime Secret/workload update using the protected
  target snapshot. Do not roll back Vault history or seal/unseal state casually.
- Revalidate providers after rollback; previously valid keys may have been
  revoked or rotated.
- If automatic synchronization is required, choose an approved Vault/Kubernetes
  integration and scoped role as a separate change. Configure refresh/rotation
  and rollout semantics before relying on it.
- No Vault storage-engine upgrade or bulk secret-copy command is prescribed:
  neither was needed or validated in dev.
