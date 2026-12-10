# Dev model and credential inventory

Snapshot: **2026-12-10**. Source catalogue:
`legoaidb.public.llm_models` (**56 rows: 38 shared, 18 tenant-scoped**).
The catalogue is not a deployment health check. Names below are recorded
configuration, not a claim that every model exists at every provider endpoint.

## Models actually validated or enabled

| Provider / selection | Source | Validation | Applied to Intugle Flow |
| --- | --- | --- | --- |
| Azure AI Foundry / `gpt-4.1` | Shared row **14**, Vault KV v2 reference | Tiny completion; live Agent; Assistant greeting; A2A calls passed | Matching key/endpoint in provider Secret; explicitly enabled for the verified dev account. |
| Azure AI Foundry / `text-embedding-3-small` | Validated against the shared US Azure resource using row 14's credential | **1536 dimensions**; SDK, Memory ingestion/persistence/integrity and semantic search passed | Explicitly enabled; original NewDocument provider/model selection retained. |
| Google Generative AI / `gemini-2.5-flash` | Shared row **43** Vault credential matches the previously used dev key | Tiny completion and live Agent passed | Matching key in provider Secret; explicitly enabled for the verified dev account. |
| AWS Bedrock / `claude-sonnet-4.5` | Shared row **29**, Vault **version 3** | STS and tiny Bedrock completion passed in `ap-south-1`; STS also passed in the new pod | Two AWS credential fields reconciled to Vault; region retained. SDK validation, not a generic application Agent run. |
| Azure / `gpt-4o-mini` | Shared row **13**, separate India resource | Tiny completion passed | **Not** enabled against the shared US endpoint; using that endpoint previously gave DeploymentNotFound. |
| Azure memory embedding configuration / `ada` | Shared rows **44** and **78**, Vault **version 1** | Both returned **1536 dimensions** | Not substituted for NewDocument's `text-embedding-3-small`. Same dimensions do not make models interchangeable. |

Bedrock row 29's validated inference identifier:
`global.anthropic.claude-sonnet-4-5-20250929-v1:0`.

Non-secret Azure routing observed:

| Row | Endpoint | Deployment / API version |
| --- | --- | --- |
| 14 | `https://intugle-saas-us-resource.cognitiveservices.azure.com/` | `gpt-4.1`, `2024-12-01-preview`; the application uses the resource's `/openai/v1` endpoint. |
| 13 | `https://ontolite-dev-in.openai.azure.com/` | `gpt-4o-mini`, `2024-12-01-preview`. |
| 44 | `https://ontolite-dev-in.cognitiveservices.azure.com/` | `ada`, `2025-03-01-preview`. |
| 78 | `https://ontolite-dev-in.openai.azure.com/` | `ada`, `2024-12-01-preview`. |

Only the three Azure/Google selections above were explicitly enabled through
`POST /api/v1/models/enabled_models` for the verified dev account. Enablement is
per-user through `__enabled_models__`; existing provider discovery/default flags
were not globally rewritten. No replacement credentials are needed for these
tested models. Other users and endpoints require their own validation.

## Where credentials live

| Location | Purpose / treatment |
| --- | --- |
| `vault/vault-autounseal`, service `vault-autounseal.vault.svc.cluster.local:8200` | Correct dev Vault, active/unsealed; KV v2 mount `dev/subscriptions/`. |
| `legoaidb.public.llm_models.cred_path` | References to Vault credentials. `configuration` also has legacy inline values; those can differ from Vault. |
| Kubernetes Secret `langflow/langflow-dev-model-credentials` | Shared validated provider credentials injected into the backend. |
| Langflow PostgreSQL `variable` | Encrypted user-saved application variables/credentials. |
| Langflow PostgreSQL `mcp_server` | Encrypted MCP configuration secrets. |
| Kubernetes Secret `langflow/langflow-signing-key` | Preserved signing/encryption key; read-only mount and config-path symlink. |
| Protected operator backups outside Git | Original key, database dumps and pre-change Secret/configuration snapshots; sensitive and not a permanent backup service. |

Provider Secret keys, **not their values**:

```text
AZURE_AI_FOUNDRY_API_KEY
AZURE_AI_FOUNDRY_ENDPOINT
GOOGLE_API_KEY
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
AWS_DEFAULT_REGION
AWS_REGION
```

No direct `OPENAI_API_KEY` was configured for the tested Azure selections.
Do not map Azure credentials to the direct OpenAI provider or expose keys in
flow exports, documentation, CLI output or PR bodies.

## All shared catalogue entries

`model_type` is the database's recorded classification. Several embedding,
parsing and OCR-like configurations are labelled `llm` there; the name/config
determines their actual role. All listed shared entries have a `cred_path`
reference. **Unlisted in the validation table means not validated by this work.**

| Row | Catalogue name | Provider ID | Recorded model type |
| --- | --- | --- | --- |
| 1 | `gpt-4o` | `azure-openai` | `llm` |
| 10 | `gpt-5-mini` | `azure-openai` | `llm` |
| 11 | `gpt-5-chat` | `azure-openai` | `llm` |
| 13 | `gpt-4o-mini` | `azure-openai` | `llm` |
| 14 | `gpt-4.1` | `azure-openai` | `llm` |
| 16 | `gpt-4.1-mini` | `azure-openai` | `llm` |
| 17 | `gemini-3-flash-preview` | `google` | `llm` |
| 18 | `gemini-3-pro-preview` | `google` | `llm` |
| 19 | `gemini-flash-lite-preview` | `google` | `llm` |
| 20 | `gemini-flash-latest` | `google` | `llm` |
| 21 | `gpt-5.4` | `azure-openai` | `llm` |
| 22 | `claude-3-sonnet` | `aws` | `llm` |
| 23 | `claude-3.5-sonnet` | `aws` | `llm` |
| 24 | `claude-3-haiku` | `aws` | `llm` |
| 25 | `claude-3.7-sonnet` | `aws` | `llm` |
| 26 | `claude-sonnet-4` | `aws` | `llm` |
| 27 | `claude-haiku-4.5` | `aws` | `llm` |
| 28 | `claude-opus-4.5` | `aws` | `llm` |
| 29 | `claude-sonnet-4.5` | `aws` | `llm` |
| 30 | `claude-3.5-sonnet-v2` | `aws` | `llm` |
| 31 | `gpt-4o-2` | `azure-openai` | `llm` |
| 32 | `databricks-gpt-5-mini` | `databricks` | `llm` |
| 40 | `gpt-5.3-codex` | `azure-openai` | `llm` |
| 43 | `gemini-2.5-flash` | `google` | `llm` |
| 44 | `memory-agent-embedding` | `azure-openai` | `llm` |
| 65 | `mem0_default_embedding_model` | `any` | `llm` |
| 68 | `jev` | `typesafe-ai` | `llm` |
| 69 | `DeepSeek-V4.1-Flash` | `azure-openai` | `llm` |
| 70 | `gpt-6-luna` | `azure-openai` | `llm` |
| 71 | `jev-latest` | `typesafe-ai` | `llm` |
| 72 | `saaras:v3-realtime` | `sarvam` | `speech_to_text` |
| 73 | `saaras:v4` | `sarvam` | `speech_to_text` |
| 74 | `gpt-live-transcribe` | `azure-openai` | `speech_to_text` |
| 75 | `scribe_v2_realtime` | `elevenlabs` | `speech_to_text` |
| 76 | `scribe_v3_live` | `elevenlabs` | `speech_to_text` |
| 78 | `memory_default_embedding_model` | `any` | `llm` |
| 100 | `llama-parse` | `llama_cloud` | `llm` |
| 101 | `gemini-unstructured` | `google` | `llm` |

The remaining **18 tenant-scoped rows** cover tenant Azure/Google LLMs and
PaddleOCR, Azure Document Intelligence, AWS Textract and Google Document AI
configurations. Their credentials were not assigned to the shared backend.
Tenant identifiers, credential paths and secret values are intentionally omitted.
All 29 installed provider bundles were retained independently of this catalogue.
