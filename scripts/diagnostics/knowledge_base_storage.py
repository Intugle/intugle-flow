"""Read-only Kubernetes/SQL/filesystem evidence; never launch a storage migration."""

from __future__ import annotations

import argparse
import json
import subprocess
from uuid import UUID

PROBE = r"""
import json
import os
import sqlite3
import stat
import sys
from pathlib import Path
from importlib.metadata import PackageNotFoundError, version

def inspect_directory(path, kb_id):
    result = {"path": str(path), "exists": path.exists(), "symlink": path.is_symlink()}
    if path.is_symlink() or path.parent.is_symlink() or not path.is_dir():
        return result
    files = []
    for entry in sorted(path.iterdir()):
        info = entry.lstat()
        files.append({"name": entry.name, "bytes": info.st_size,
                      "uid": info.st_uid, "gid": info.st_gid,
                      "mode": oct(stat.S_IMODE(info.st_mode)),
                      "symlink": entry.is_symlink()})
    result["files"] = files
    sidecar = path / "embedding_metadata.json"
    if sidecar.is_file() and not sidecar.is_symlink() and sidecar.stat().st_size <= 65536:
        try:
            data = json.loads(sidecar.read_text())
            if not isinstance(data, dict):
                raise ValueError("Sidecar is not an object")
            result["sidecar"] = {k: data[k] for k in
                ("id", "kb_id", "chunks", "words", "characters", "created_at") if k in data}
            result["sidecar_id_matches"] = data.get("id", data.get("kb_id")) == kb_id
        except (OSError, ValueError, TypeError) as error:
            result["sidecar_error"] = type(error).__name__
    database = path / "chroma.sqlite3"
    if database.is_file() and not database.is_symlink():
        if database.stat().st_size == 0:
            result["sqlite"] = {"zero_bytes": True, "opened": False}
        else:
            # immutable avoids WAL/SHM creation; pending journal/WAL is not recovered or certified.
            try:
                connection = sqlite3.connect(database.absolute().as_uri() + "?mode=ro&immutable=1",
                                             uri=True, timeout=2)
                try:
                    connection.execute("PRAGMA trusted_schema=OFF")
                    connection.execute("PRAGMA query_only=ON")
                    tables = {row[0] for row in connection.execute(
                        "SELECT name FROM sqlite_master WHERE type='table'")}
                    counts = {}
                    for table in ("collections", "segments", "embeddings", "embeddings_queue"):
                        if table in tables:
                            counts[table] = connection.execute("SELECT count(*) FROM " + table).fetchone()[0]
                    result["sqlite"] = {"opened": True, "base_file_only": True,
                                        "tables": sorted(tables), "counts": counts}
                finally:
                    connection.close()
            except (OSError, sqlite3.Error) as error:
                result["sqlite"] = {"opened": False, "error": type(error).__name__}
    return result

def probe(kb):
    if not isinstance(kb["name"], str) or kb["name"] in ("", ".", "..") or any(
            c in kb["name"] for c in ("/", "\\", "\x00")):
        raise ValueError("Knowledge-base name must be a single path segment")
    from uuid import UUID
    UUID(kb["owner_id"])
    configured = os.environ.get("LANGFLOW_KNOWLEDGE_BASES_DIR") or "~/.langflow/knowledge_bases"
    current = Path(configured).expanduser().absolute()
    config = os.environ.get("LANGFLOW_CONFIG_DIR")
    roots = [current]
    if config:
        candidate = Path(config) / "knowledge_bases"
        if candidate != current:
            roots.append(candidate)
    report = {"uid": os.getuid(), "gid": os.getgid(), "home": os.environ.get("HOME"),
              "workers_environment": os.environ.get("LANGFLOW_WORKERS"),
              "kubernetes_detected": bool(os.environ.get("KUBERNETES_SERVICE_HOST")),
              "composio_environment_key_present": bool(os.environ.get("COMPOSIO_API_KEY")),
              "versions": {}, "roots": [], "mounts": []}
    for package in ("langflow-base", "lfx", "composio", "composio-langchain"):
        try:
            report["versions"][package] = version(package)
        except PackageNotFoundError:
            report["versions"][package] = None
    for root in roots:
        item = {"root": str(root), "is_current_scanner_root": root == current,
                "exists": root.exists(), "symlink": root.is_symlink(), "candidates": []}
        if root.is_dir() and not root.is_symlink():
            folders = sorted(root.iterdir())
            item["owner_scan_truncated"] = len(folders) > 500
            for folder in folders[:500]:
                if folder.name == ".migration" or folder.is_symlink() or not folder.is_dir():
                    continue
                source = folder / kb["name"]
                if source.exists() or source.is_symlink():
                    item["candidates"].append(inspect_directory(source, kb["id"]))
        report["roots"].append(item)
    if config:
        upload = Path(config) / kb["owner_id"]
        report["owner_upload"] = inspect_directory(upload, kb["id"])
    for line in Path("/proc/self/mountinfo").read_text().splitlines():
        before, after = line.split(" - ", 1)
        fields = before.split()
        if fields[4] in ("/app/data", "/app/vector-store", "/tmp"):
            report["mounts"].append({"path": fields[4], "filesystem": after.split()[0]})
    return report

if __name__ == "__main__":
    print(json.dumps(probe(json.load(sys.stdin))))
"""


def read_json(command: list[str], *, payload: dict | None = None) -> dict:
    result = subprocess.run(  # noqa: S603 -- fixed kubectl subcommands, no host shell
        command, input=json.dumps(payload) if payload is not None else None, capture_output=True, text=True, check=False
    )
    if result.returncode:
        # Do not echo command output: a remote tool could include credentials in its errors.
        msg = "Read-only kubectl command failed; check namespace, RBAC, pod names and PostgreSQL access"
        raise RuntimeError(msg)
    return json.loads(result.stdout)


def diagnose(namespace: str, statefulset: str, postgres_pod: str, kb_id: UUID) -> dict:
    kb_id = UUID(str(kb_id))
    prefix = ["kubectl", "-n", namespace]
    workload = read_json([*prefix, "get", "statefulset", statefulset, "-o", "json"])
    pods = read_json([*prefix, "get", "pods", "-o", "json"])["items"]
    pod = next(
        p
        for p in pods
        if p["status"].get("phase") == "Running"
        and any(owner["uid"] == workload["metadata"]["uid"] for owner in p["metadata"].get("ownerReferences", []))
    )
    # UUID is validated by argparse. SQL reads only metadata, never credential values or document text.
    sql = f"""
    BEGIN TRANSACTION READ ONLY;
    SELECT json_build_object(
      'id',k.id,'name',k.name,'owner_id',u.id,'owner_username',u.username,
      'owner_created_at',u.create_at,'kb_created_at',k.created_at,
      'backend_type',k.backend_type,'storage_state',k.storage_state,
      'storage_generation',k.storage_generation,'chunks',k.chunks,'words',k.words,
      'migration_id',m.id,'phase',m.phase,'error_code',m.error_code,
      'source_identity',m.source_identity,'source_fingerprint',m.source_fingerprint,
      'attempts',m.attempts)
    FROM knowledge_base k JOIN "user" u ON u.id=k.user_id
    LEFT JOIN knowledge_base_storage_migration m ON m.id=k.active_migration_id
    WHERE k.id='{kb_id}';
    ROLLBACK;
    """  # noqa: S608 -- canonical UUID cannot contain SQL syntax
    query = (
        'PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=15000" '
        'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DATABASE" '
        '-qAt -v ON_ERROR_STOP=1 -c "$1"'
    )
    kb = read_json([*prefix, "exec", postgres_pod, "--", "sh", "-c", query, "sh", sql])
    container = pod["spec"]["containers"][0]
    runtime = read_json(
        [*prefix, "exec", "-i", pod["metadata"]["name"], "-c", container["name"], "--", "python", "-c", PROBE],
        payload=kb,
    )
    volumes = []
    for volume in pod["spec"]["volumes"]:
        claim = volume.get("persistentVolumeClaim", {}).get("claimName")
        if not claim:
            continue
        pvc = read_json([*prefix, "get", "pvc", claim, "-o", "json"])
        pv = read_json(["kubectl", "get", "pv", pvc["spec"]["volumeName"], "-o", "json"])
        volumes.append(
            {
                "volume": volume["name"],
                "claim": claim,
                "claim_uid": pvc["metadata"]["uid"],
                "pv": pv["metadata"]["name"],
                "storage_class": pvc["spec"].get("storageClassName"),
                "access_modes": pvc["spec"].get("accessModes"),
                "driver": pv["spec"].get("csi", {}).get("driver"),
                "mount_options": pv["spec"].get("mountOptions", []),
            }
        )
    return {
        "namespace": namespace,
        "pod": pod["metadata"]["name"],
        "image": container["image"],
        "replicas": workload["spec"]["replicas"],
        "security_context": pod["spec"].get("securityContext"),
        "volume_mounts": container.get("volumeMounts"),
        "persistent_volumes": volumes,
        "knowledge_base": kb,
        "runtime": runtime,
        "limitations": [
            "Only current root and CONFIG_DIR/knowledge_bases candidate are inspected; "
            "other historical roots need review.",
            "At most 500 owner folders per root; no recursive document search or unpickling.",
            "SQLite inspection is immutable base-file-only; it does not recover or certify pending WAL/journal data.",
            "No migration services, retries, locks, target stores or database mutations are invoked.",
        ],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--namespace", default="langflow")
    parser.add_argument("--statefulset", default="langflow-service")
    parser.add_argument("--postgres-pod", default="langflow-postgresql-0")
    parser.add_argument("--kb-id", type=UUID, required=True)
    args = parser.parse_args()
    print(json.dumps(diagnose(args.namespace, args.statefulset, args.postgres_pod, args.kb_id), indent=2))
