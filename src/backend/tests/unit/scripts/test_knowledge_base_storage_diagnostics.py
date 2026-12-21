"""The diagnostic probe must not create stores, follow source symlinks or expose sidecar secrets."""

import json
import runpy
import sqlite3
from pathlib import Path

PROBE = runpy.run_path(str(Path(__file__).resolve().parents[5] / "scripts/diagnostics/knowledge_base_storage.py"))[
    "PROBE"
]


def probe_functions():
    namespace = {"__name__": "diagnostic_test"}
    exec(compile(PROBE, "<readonly-probe>", "exec"), namespace)  # noqa: S102 -- our fixed probe source
    return namespace


def test_zero_byte_store_is_not_opened_or_modified(tmp_path):
    database = tmp_path / "chroma.sqlite3"
    database.touch()
    before = database.stat().st_mtime_ns
    result = probe_functions()["inspect_directory"](tmp_path, "original-id")
    assert result["sqlite"] == {"zero_bytes": True, "opened": False}
    assert database.stat().st_mtime_ns == before
    assert list(tmp_path.iterdir()) == [database]


def test_sqlite_read_does_not_create_wal_or_shm(tmp_path):
    database = tmp_path / "chroma.sqlite3"
    with sqlite3.connect(database) as connection:
        connection.execute("CREATE TABLE embeddings(id INTEGER)")
        connection.executemany("INSERT INTO embeddings VALUES (?)", [(1,), (2,)])
    before = database.read_bytes()
    result = probe_functions()["inspect_directory"](tmp_path, "original-id")
    assert result["sqlite"]["counts"] == {"embeddings": 2}
    assert database.read_bytes() == before
    assert list(tmp_path.iterdir()) == [database]


def test_source_symlinks_are_not_followed(tmp_path):
    source = tmp_path / "link"
    target = tmp_path / "target"
    target.mkdir()
    source.symlink_to(target, target_is_directory=True)
    result = probe_functions()["inspect_directory"](source, "original-id")
    assert result["symlink"] is True
    assert "files" not in result


def test_sidecar_reports_identity_without_credentials(tmp_path):
    sidecar = tmp_path / "embedding_metadata.json"
    sidecar.write_text(json.dumps({"id": "different-id", "chunks": 0, "api_key": "fixture-only-secret"}))
    result = probe_functions()["inspect_directory"](tmp_path, "original-id")
    assert result["sidecar_id_matches"] is False
    assert result["sidecar"] == {"id": "different-id", "chunks": 0}
    assert "fixture-only-secret" not in json.dumps(result)


def test_missing_root_does_not_get_created(tmp_path, monkeypatch):
    root = tmp_path / "missing"
    monkeypatch.setenv("LANGFLOW_KNOWLEDGE_BASES_DIR", str(root))
    monkeypatch.delenv("LANGFLOW_CONFIG_DIR", raising=False)
    result = probe_functions()["probe"](
        {"id": "original-id", "name": "NewDocument", "owner_id": "00000000-0000-0000-0000-000000000001"}
    )
    assert result["roots"][0]["exists"] is False
    assert not root.exists()


def test_database_name_cannot_escape_the_storage_root():
    import pytest

    with pytest.raises(ValueError, match="single path segment"):
        probe_functions()["probe"](
            {"id": "original-id", "name": "../private", "owner_id": "00000000-0000-0000-0000-000000000001"}
        )
