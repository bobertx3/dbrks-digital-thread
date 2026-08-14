# Provisioning & deploy

Idempotent, automated provisioning of the whole Threadafix stack. Every step is
**create-or-reuse**, so `./deploy.sh` can be re-run safely and will converge to
the desired state in any workspace.

## One command

```bash
DATABRICKS_CONFIG_PROFILE=DEFAULT ./deploy.sh
```

This runs (in order):

| Step | Script | What it ensures |
|------|--------|-----------------|
| 1 | `app` build | Frontend built and copied into `deploy/dist` |
| 2 | `provision/ensure_warehouse.py` | Serverless SQL warehouse `threadafix-dt` (create-or-reuse by name) |
| 3 | `provision/ensure_data.py` | UC medallion in `bldemos.digital_thread` via `scripts/load_uc.py` |
| 4 | `provision/ensure_genie.py` | Genie space "Threadafix Digital Thread" from `provision/genie_space.json` |
| 5 | `provision/ensure_lakebase.py` | Lakebase project `threadafix-dt`, UC catalog registration, synced tables `public.lots`/`public.lot_thread` |
| 6 | `deploy/databricks.yml` (DAB) + `provision/grants.py` | App deployed with Lakebase + Genie resources attached; SP granted SELECT |

Each `ensure_*.py` is also runnable standalone (e.g. `python3 -m provision.ensure_genie`).

## Configuration

All names/ids are in `provision/config.py`. Profile is `DATABRICKS_CONFIG_PROFILE`
(default `DEFAULT`).

## Legacy cleanup (destructive, one-time)

Removes the old `stratafix-*` apps and Lakebase project. Kept out of the deploy
path so re-deploying is never destructive.

```bash
python3 -m provision.teardown_legacy          # dry run — reports only
python3 -m provision.teardown_legacy --yes     # actually delete
```
