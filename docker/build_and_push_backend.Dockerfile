# syntax=docker/dockerfile:1
# Keep this syntax directive! It's used to enable Docker BuildKit
#
# Backend-only Langflow image
# - No frontend code or assets
# - No Playwright

ARG UV_VERSION=0.10.4
ARG PYTHON_IMAGE=registry.access.redhat.com/ubi10/python-314-minimal:10.3-1795234906
ARG NODE_VERSION=24.22.3

################################
# BUILDER
################################
FROM ghcr.io/astral-sh/uv:${UV_VERSION} AS uv_installer

# Exporting the frozen lock is cheap; dependency installation below is cached
# independently of changes to backend/provider source files.
FROM ${PYTHON_IMAGE} AS requirements
USER root
COPY --from=uv_installer /uv /usr/local/bin/uv
WORKDIR /app
COPY pyproject.toml uv.lock ./
COPY ./src/backend ./src/backend
COPY ./src/lfx ./src/lfx
COPY ./src/sdk ./src/sdk
COPY ./src/bundles ./src/bundles
COPY ./src/langflow-stepflow/pyproject.toml ./src/langflow-stepflow/pyproject.toml
COPY ./scripts/ci/export_backend_requirements.py /tmp/export_backend_requirements.py
RUN python3.14 /tmp/export_backend_requirements.py /tmp/backend-requirements.txt

FROM ${PYTHON_IMAGE} AS builder
USER root
COPY --from=uv_installer /uv /usr/local/bin/uv
COPY --from=uv_installer /uvx /usr/local/bin/uvx

WORKDIR /app

# Required for apify-client
ENV RUSTFLAGS='--cfg reqwest_unstable'

# Allow slow PyPI responses during parallel, emulated multi-platform builds.
ENV UV_HTTP_TIMEOUT=180 \
    UV_HTTP_RETRIES=5

# Install build dependencies
RUN microdnf install -y --setopt=tsflags=nodocs tar xz \
        gcc gcc-c++ make python3.14-devel \
        git-core openssh-clients \
        libxml2-devel libxslt-devel \
        curl \
    && microdnf clean all

# Create venv and install langflow-base with dependencies
# Using uv pip instead of uv sync to avoid workspace complexities
RUN uv venv /app/.venv
ENV PATH="/app/.venv/bin:$PATH"
ENV BASH_ENV="" \
    ENV="" \
    PROMPT_COMMAND=""
ENV VIRTUAL_ENV="/app/.venv"

COPY --from=requirements /tmp/backend-requirements.txt /tmp/backend-requirements.txt
RUN --mount=type=cache,target=/root/.cache/uv \
    uv pip install --no-deps -r /tmp/backend-requirements.txt \
    && uv pip install --constraint /tmp/backend-requirements.txt \
        "plotly>=6.9.0" "kaleido>=1.3.0" \
        "mem0ai>=2.0.16,<3.0.0" "azure-identity>=1.25.3,<2.0.0"

# Install local code only after the cached third-party dependencies.
COPY ./src/backend ./src/backend
COPY ./src/lfx ./src/lfx
COPY ./src/sdk ./src/sdk
COPY ./src/bundles ./src/bundles
COPY ./docker/build_lxml.sh /tmp/build_lxml.sh

# Keep the base, SDK, LFX and every standalone provider bundle.
# ``complete`` is an empty compatibility alias; PostgreSQL dependencies are installed above.
# Build lxml against UBI's patched XML libraries instead of its bundled copies.
ARG BASE_VERSION=""
RUN --mount=type=cache,target=/root/.cache/uv \
    if [ -n "$BASE_VERSION" ]; then \
        sed -i "s/^version = .*/version = \"${BASE_VERSION}\"/" \
            /app/src/backend/base/pyproject.toml; \
    fi \
    && set -- ./src/sdk ./src/lfx "./src/backend/base[complete,postgresql]" \
    && for project in ./src/bundles/*/pyproject.toml; do \
        set -- "$@" "${project%/pyproject.toml}"; \
    done \
    && uv pip install --no-deps "$@"

# Install the same base/LFX wheels published by the release workflow. The base
# wheel includes web assets, which do not belong in the backend-only image.
COPY ./.release-artifacts /tmp/release-artifacts
COPY ./scripts/ci/install_release_wheels.py /tmp/install_release_wheels.py
RUN python3.14 /tmp/install_release_wheels.py /tmp/release-artifacts \
    --python /app/.venv/bin/python \
    --mode base \
    && /app/.venv/bin/python -c 'from importlib.util import find_spec; from pathlib import Path; import shutil; shutil.rmtree(Path(find_spec("langflow").origin).parent / "frontend", ignore_errors=True)' \
    && sh /tmp/build_lxml.sh \
    && uv pip check --python /app/.venv/bin/python \
    && if [ -n "$BASE_VERSION" ]; then \
        BASE_VERSION="$BASE_VERSION" /app/.venv/bin/python -c 'import importlib.metadata as metadata, os; actual = metadata.version("langflow-base"); expected = os.environ["BASE_VERSION"]; assert actual == expected, f"langflow-base version {actual} != {expected}"'; \
    fi

################################
# RUNTIME
################################
FROM ${PYTHON_IMAGE} AS runtime
USER root
# Install minimal runtime dependencies
RUN microdnf update -y \
    && microdnf install -y --setopt=tsflags=nodocs curl git-core openssh-clients libpq libxml2 libxslt shadow-utils tar xz \
    && useradd --uid 1000 --gid 0 --no-create-home --home-dir /app/data user \
    && microdnf remove -y shadow-utils \
    && microdnf clean all
COPY --from=uv_installer /uv /usr/local/bin/uv
COPY --from=uv_installer /uvx /usr/local/bin/uvx
RUN --mount=type=cache,target=/root/.cache/uv \
    UV_HTTP_TIMEOUT=180 UV_HTTP_RETRIES=5 \
    uv pip install --python "$(command -v python3.14)" --no-deps --upgrade "pip==26.2.2"
# Install Node.js (required for npx-based MCP stdio servers).
# NODE_VERSION and the npm major below are coupled: npm 12 requires Node
# ^22.22.2 || ^24.15.0 || >=26.0.0. Pin the npm major rather than tracking
# @latest, so the next npm major raising its engines floor cannot break this
# layer unannounced against a pinned NODE_VERSION.
ARG NODE_VERSION
COPY ./docker/install_hardened_npm.sh /tmp/install_hardened_npm.sh
RUN ARCH=$(uname -m) \
    && if [ "$ARCH" = "x86_64" ]; then NODE_ARCH="x64"; \
       elif [ "$ARCH" = "aarch64" ]; then NODE_ARCH="arm64"; \
       else NODE_ARCH="$ARCH"; fi \
    && curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz" \
    | tar -xJ -C /usr/local --strip-components=1 \
    && sh /tmp/install_hardened_npm.sh \
    && rm -f /tmp/install_hardened_npm.sh

# Copy only the virtual environment
COPY --from=builder --chown=1000:0 /app/.venv /app/.venv
COPY --chown=1000:0 ./scripts/ci/verify_lxml_runtime.py /tmp/verify_lxml_runtime.py
RUN /app/.venv/bin/python -c 'from importlib.metadata import distributions; raise SystemExit("accelerate is forbidden in release images (CVE-2026-69112)" if any(distributions(name="accelerate")) else 0)'
RUN /app/.venv/bin/python /tmp/verify_lxml_runtime.py && rm /tmp/verify_lxml_runtime.py
ENV PATH="/app/.venv/bin:$PATH"
ENV HOME=/app/data
ENV BASH_ENV="" \
    ENV="" \
    PROMPT_COMMAND=""

# Create home directory and ensure proper ownership
# The user needs write access to /app/data (home) and /app (workdir).
# Also pre-create /app/langflow (LANGFLOW_CONFIG_DIR used by the docker_example
# compose file) with the non-root user as owner, so a fresh named volume mounted
# at /app/langflow inherits the correct ownership/permissions and the in-container
# uid=1000 user can write secret_key, profile_pictures, etc. Without this, the
# volume would be initialized as root:root and Langflow would crash with
# PermissionError on /app/langflow/secret_key (issue #10437).
# Note: .venv is already owned by 1000:0 via COPY --chown above, so no recursive chown needed
RUN mkdir -p /app/data /app/langflow \
    && chown -R 1000:0 /app/data /app/langflow \
    && chmod -R g+rwX /app/data /app/langflow \
    && chown 1000:0 /app

LABEL org.opencontainers.image.title=langflow-backend
LABEL org.opencontainers.image.authors=['Langflow']
LABEL org.opencontainers.image.licenses=MIT
LABEL org.opencontainers.image.url=https://github.com/langflow-ai/langflow
LABEL org.opencontainers.image.source=https://github.com/langflow-ai/langflow

USER user
WORKDIR /app

ENV LANGFLOW_HOST=0.0.0.0
ENV LANGFLOW_PORT=7860

# secuirty options
ENV LANGFLOW_AUTO_LOGIN=false

CMD ["python", "-m", "langflow", "run", "--backend-only"]
