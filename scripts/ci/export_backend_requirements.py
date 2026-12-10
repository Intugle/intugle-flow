"""Export the existing backend/provider profile without resolving it during Docker builds."""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import tomllib


def export_backend_requirements(root: Path, output: Path) -> None:
    """Keep every bundled provider and omit development-only dependencies."""
    projects = [
        root / "src/sdk/pyproject.toml",
        root / "src/lfx/pyproject.toml",
        root / "src/backend/base/pyproject.toml",
        *sorted((root / "src/bundles").glob("*/pyproject.toml")),
    ]
    command = [
        "uv",
        "export",
        "--frozen",
        "--no-dev",
        "--no-default-groups",
        "--no-emit-workspace",
        "--no-hashes",
        "--no-header",
        "--no-annotate",
        "--extra",
        "all-no-torch",
        "--extra",
        "postgresql",
    ]
    for project in projects:
        command.extend(["--package", tomllib.loads(project.read_text())["project"]["name"]])
    requirements = subprocess.run(command, cwd=root, check=True, capture_output=True, text=True).stdout  # noqa: S603
    if re.search(r"^virtualenv==", requirements, re.MULTILINE):
        msg = "Runtime virtualenv requires revisiting the packaging compatibility pin"
        raise ValueError(msg)
    # packaging 26 is needed by dev-only virtualenv; runtime SDKs still require packaging <25.
    requirements, count = re.subn(r"^packaging==[^\n]+$", "packaging==24.2", requirements, flags=re.MULTILINE)
    if count != 1:
        msg = "Expected one packaging requirement in the backend lock export"
        raise ValueError(msg)
    output.write_text(requirements)


if __name__ == "__main__":
    export_backend_requirements(Path.cwd(), Path(sys.argv[1]))
