# Intugle Flow

![Intugle Flow](./src/frontend/src/assets/IntugleLogo.svg)

[![Release Notes](https://img.shields.io/github/release/Intugle/intugle-flow?style=flat-square)](https://github.com/Intugle/intugle-flow/releases)
[![License](https://img.shields.io/badge/license-MIT-orange)](./LICENSE)
[![Issues](https://img.shields.io/github/issues/Intugle/intugle-flow)](https://github.com/Intugle/intugle-flow/issues)

**Intugle Flow** is Intugle's fork of [Langflow](https://github.com/langflow-ai/langflow),
a visual platform for building AI agents and workflows. This repository preserves
upstream provider integrations while adding Intugle branding and deployment
customizations. The current source version is **1.13.5**.

Python package names, imports and the `langflow` CLI retain their upstream names.
Installing the public `langflow` PyPI package or running `langflowai/langflow`
does **not** install this fork's changes.

## Features

- Visual workflow builder and interactive Playground.
- Multi-agent orchestration and A2A publishing/conversations.
- API endpoints, JSON flow export/import, and MCP servers/tools.
- Knowledge bases and persistent Memory with supported vector backends.
- Provider bundles, including Azure, Google, OpenAI, AWS and Composio integrations.
- Traces, span inspection and observability integrations.
- Authentication, provider controls and administrator policies; review the
  deployment configuration before exposing code execution.

Provider availability is not credential validation. Composio components require
their own Composio API key and connected accounts; LLM keys do not authorize them.

## Run this fork from source

Prerequisites: Python **3.10–3.14**, Node.js **20.19+**, npm, `make`, and
[uv](https://docs.astral.sh/uv/getting-started/installation/) **0.4+**.

```shell
git clone https://github.com/Intugle/intugle-flow.git
cd intugle-flow
make init
```

Set a strong administrator password privately and require authentication (Bash):

```shell
read -rsp "Intugle Flow administrator password: " LANGFLOW_SUPERUSER_PASSWORD
echo
export LANGFLOW_SUPERUSER_PASSWORD
export LANGFLOW_AUTO_LOGIN=false
make run_cli
```

Open `http://127.0.0.1:7860`. Sign in as `langflow`, or the username configured
through `LANGFLOW_SUPERUSER`. Never commit passwords or API keys.

For hot-reload development, run `make backend` and `make frontend` in separate
terminals after setup. See [DEVELOPMENT.md](./DEVELOPMENT.md).

## Kubernetes, models and release handoff

Use images built from an Intugle release commit in your own approved registry.
Pin image digests for deployment; an upstream image or an old dev digest does
not contain newly merged fork fixes.

Start with [deployment documentation](./docs/deployment/README.md):

- [Dev remediation and staging handoff](./docs/deployment/dev-remediation-staging-handoff.md).
- [Validated models and credential locations](./docs/deployment/dev-model-credentials.md).
- [PostgreSQL migration record](./docs/deployment/database-migration-record.md).
- [Vault reconciliation and staging procedure](./docs/deployment/vault-credential-migration.md).
- [Knowledge-base storage investigation](./docs/deployment/knowledge-base-storage-investigation.md).

The dev deployment is `https://flow-dev.intugle.ai`, reached from
`https://dev.intugle.ai`. Its permissive custom-code flags are **dev-only**, not a
recommended staging/production policy.

### Knowledge-base upgrades

Langflow 1.13+ replaces local legacy Chroma storage with SQLite storage. A
successful PostgreSQL schema upgrade does not prove that legacy vectors were
recovered. Keep original stores and matching signing keys; do not delete bases,
clear migration fences or manufacture data from cached chunk counts.

The [read-only diagnostic](./scripts/diagnostics/knowledge_base_storage.py)
inspects a selected KB's owner, mounts, paths and migration prerequisites without
running a migration. Read the investigation before attempting recovery.

## Security and contribution

- See [SECURITY.md](./SECURITY.md) and [CONTRIBUTING.md](./CONTRIBUTING.md).
- Keep provider credentials in approved secret storage and encrypted application
  variables, not flow exports, source files, logs or Git.
- Custom components, the Assistant and STDIO MCP can execute backend code.
  Grant access only to trusted users and use the appropriate environment policy.
- Review recorded security and data-recovery blockers before promoting a release.

## Upstream attribution

Intugle Flow is based on the MIT-licensed
[Langflow project](https://github.com/langflow-ai/langflow). Original licensing,
copyright notices and upstream contributor attribution are retained. Upstream
documentation remains useful for compatible APIs/components, but fork release
and deployment records are maintained in this repository.
