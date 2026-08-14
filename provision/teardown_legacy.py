"""One-time, DESTRUCTIVE cleanup of the old stratafix-* resources.

Kept separate from the deploy path so re-running a deploy is never destructive.
Deletes the two legacy apps and the legacy Lakebase project (and all its data).
Requires --yes to actually delete; otherwise it only reports what it would do.

    python -m provision.teardown_legacy          # dry run
    python -m provision.teardown_legacy --yes     # delete
"""
import sys

from . import config
from ._common import dbx, dbx_try, log


def teardown(confirm: bool) -> None:
    for app in config.LEGACY_APPS:
        if not dbx_try("apps", "get", app):
            log(f"app '{app}' already gone")
            continue
        if not confirm:
            log(f"[dry-run] would delete app '{app}'")
            continue
        log(f"deleting app '{app}' ...")
        dbx("apps", "delete", app)

    proj = f"projects/{config.LEGACY_LAKEBASE_PROJECT}"
    if dbx_try("postgres", "get-project", proj):
        if confirm:
            log(f"deleting lakebase project '{config.LEGACY_LAKEBASE_PROJECT}' (all data) ...")
            dbx("postgres", "delete-project", proj)
        else:
            log(f"[dry-run] would delete lakebase project '{config.LEGACY_LAKEBASE_PROJECT}'")
    else:
        log(f"lakebase project '{config.LEGACY_LAKEBASE_PROJECT}' already gone")

    log("teardown complete" if confirm else "dry run complete — pass --yes to delete")


if __name__ == "__main__":
    teardown("--yes" in sys.argv[1:])
