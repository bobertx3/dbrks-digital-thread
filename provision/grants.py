"""Grant the app's service principal read access to the synced tables.

The app SP has CAN_CONNECT_AND_CREATE (it creates+owns its own lot_actions
schema), but the synced tables in `public` are owned by the project creator, so
the SP needs SELECT granted explicitly. Run after the app is deployed (the SP
exists) and the synced tables are ONLINE.

Connects with psycopg using a short-lived OAuth credential (same pattern as the
app's server.py) so no local `psql` binary is required.
"""
import socket
import sys

import psycopg

from . import config
from ._common import dbx, log


def grant_sp() -> None:
    app = dbx("apps", "get", config.APP_NAME)
    sp = app.get("service_principal_client_id") or app.get("service_principal_id")
    if not sp:
        raise RuntimeError(f"could not resolve service principal for app {config.APP_NAME}")
    me = dbx("current-user", "me")["userName"]

    ep = f"{config.branch_path()}/endpoints/primary"
    host = dbx("postgres", "get-endpoint", ep)["status"]["hosts"]["host"]
    token = dbx("postgres", "generate-database-credential", ep)["token"]

    # macOS getaddrinfo can choke on the long hostname; resolve explicitly and
    # pass hostaddr while keeping host for TLS SNI.
    conn_kwargs = dict(
        host=host, user=me, password=token,
        dbname=config.LAKEBASE_PG_DATABASE, sslmode="require",
    )
    try:
        conn_kwargs["hostaddr"] = socket.gethostbyname(host)
    except OSError:
        pass

    log(f"granting SELECT on public to app SP {sp} ...")
    stmts = [
        f'GRANT USAGE ON SCHEMA public TO "{sp}"',
        f'GRANT SELECT ON ALL TABLES IN SCHEMA public TO "{sp}"',
        f'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO "{sp}"',
    ]
    with psycopg.connect(**conn_kwargs) as conn:
        with conn.cursor() as cur:
            for s in stmts:
                cur.execute(s)
        conn.commit()
    log("grants applied")


if __name__ == "__main__":
    try:
        grant_sp()
    except Exception as e:  # non-fatal: app may still work if SP already granted
        log(f"WARN: grant step failed: {e}")
        sys.exit(0)
