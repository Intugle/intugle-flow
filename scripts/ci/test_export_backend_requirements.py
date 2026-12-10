"""Backend lock export must preserve providers and reject incompatible runtime profiles."""

from pathlib import Path
from types import SimpleNamespace

import pytest

from scripts.ci.export_backend_requirements import export_backend_requirements


@pytest.fixture
def project(tmp_path: Path) -> Path:
    for directory, name in [
        ("src/sdk", "langflow-sdk"),
        ("src/lfx", "lfx"),
        ("src/backend/base", "langflow-base"),
        ("src/bundles/provider", "lfx-provider"),
    ]:
        path = tmp_path / directory
        path.mkdir(parents=True)
        (path / "pyproject.toml").write_text(f'[project]\nname = "{name}"\n')
    return tmp_path


def test_preserves_all_providers_and_uses_the_frozen_runtime_lock(project, monkeypatch):
    """Only the incompatible dev packaging override changes in the exported requirements."""
    calls = []

    def run(command, **kwargs):
        calls.append((command, kwargs))
        return SimpleNamespace(stdout="packaging==26.4\nprovider-sdk==1.2.3\n")

    monkeypatch.setattr("scripts.ci.export_backend_requirements.subprocess.run", run)
    output = project / "requirements.txt"
    export_backend_requirements(project, output)
    command, kwargs = calls[0]
    assert kwargs["cwd"] == project
    assert {"--frozen", "--no-dev", "--no-default-groups", "all-no-torch", "postgresql"} <= set(command)
    assert {"langflow-sdk", "lfx", "langflow-base", "lfx-provider"} <= set(command)
    assert output.read_text() == "packaging==24.2\nprovider-sdk==1.2.3\n"


@pytest.mark.parametrize(
    ("requirements", "error"),
    [
        ("virtualenv==21.15.6\npackaging==26.4\n", "Runtime virtualenv"),
        ("provider-sdk==1.2.3\n", "Expected one packaging"),
    ],
)
def test_rejects_incompatible_or_incomplete_exports(project, monkeypatch, requirements, error):
    """Fail before installation rather than silently weakening dependency checks."""
    monkeypatch.setattr(
        "scripts.ci.export_backend_requirements.subprocess.run",
        lambda *_args, **_kwargs: SimpleNamespace(stdout=requirements),
    )
    output = project / "requirements.txt"
    with pytest.raises(ValueError, match=error):
        export_backend_requirements(project, output)
    assert not output.exists()
