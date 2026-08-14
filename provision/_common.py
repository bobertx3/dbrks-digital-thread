"""Thin wrappers over the `databricks` CLI shared by the provision scripts.

Logs go to stderr so each `ensure_*` script can print its single result value
(warehouse id, space id, …) to stdout for the deploy glue to capture.
"""
import json
import subprocess
import sys

from . import config


def log(msg: str) -> None:
    print(f"[provision] {msg}", file=sys.stderr, flush=True)


def _run(args: list[str], json_out: bool):
    cmd = ["databricks", *args, "--profile", config.PROFILE]
    if json_out:
        cmd += ["-o", "json"]
    return subprocess.run(cmd, capture_output=True, text=True)


def dbx(*args: str, json_out: bool = True):
    """Run a databricks CLI command; raise on failure. Returns parsed JSON
    (json_out=True) or raw stdout text (json_out=False)."""
    r = _run(list(args), json_out)
    if r.returncode != 0:
        raise RuntimeError(f"$ databricks {' '.join(args)}\n{r.stdout}\n{r.stderr}")
    if not json_out:
        return r.stdout
    out = r.stdout.strip()
    return json.loads(out) if out else None


def dbx_try(*args: str, json_out: bool = True):
    """Like dbx but returns None if the command fails (e.g. resource not found)."""
    r = _run(list(args), json_out)
    if r.returncode != 0:
        return None
    if not json_out:
        return r.stdout
    out = r.stdout.strip()
    return json.loads(out) if out else None


def as_list(resp, key: str) -> list:
    """CLI list output is sometimes a bare array, sometimes {key: [...]}."""
    if resp is None:
        return []
    if isinstance(resp, list):
        return resp
    return resp.get(key, []) or []
