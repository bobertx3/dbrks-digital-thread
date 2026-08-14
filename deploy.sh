#!/usr/bin/env bash
#
# Idempotent end-to-end deploy of the Threadafix app + all its dependencies.
# Safe to re-run: every step is create-or-reuse. Destructive cleanup of the old
# stratafix-* resources lives separately in provision/teardown_legacy.py.
#
#   ./deploy.sh                        # deploy to the DEFAULT profile
#   DATABRICKS_CONFIG_PROFILE=foo ./deploy.sh
#
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
PROFILE="${DATABRICKS_CONFIG_PROFILE:-DEFAULT}"
export DATABRICKS_CONFIG_PROFILE="$PROFILE"
APP="threadafix-line-intel-full"

echo "==> [1/6] Building frontend bundle"
( cd app && npm install --no-audit --no-fund && npm run build )
rm -rf deploy/dist && cp -r app/dist deploy/dist

echo "==> [2/6] SQL warehouse (create-or-reuse)"
WID="$(python3 -m provision.ensure_warehouse)"
echo "    warehouse: $WID"

echo "==> [3/6] Unity Catalog medallion (idempotent)"
python3 -m provision.ensure_data "$WID"

echo "==> [4/6] Genie space (find-or-create)"
SPACE_ID="$(python3 -m provision.ensure_genie "$WID")"
echo "    genie space: $SPACE_ID"

echo "==> [5/6] Lakebase project + synced tables (idempotent)"
python3 -m provision.ensure_lakebase

echo "==> [6/6] Deploy app bundle + grant SP + verify"
# Export so both `deploy` and `run` see the variable.
export BUNDLE_VAR_genie_space_id="$SPACE_ID"
( cd deploy && databricks bundle deploy -t dev --profile "$PROFILE" )
# `bundle deploy` uploads code + creates/updates the app resource; `run` deploys
# and starts the new app version.
( cd deploy && databricks bundle run "$APP" -t dev --profile "$PROFILE" )

python3 -m provision.grants || true

echo "==> App status:"
databricks apps get "$APP" --profile "$PROFILE" -o json \
  | python3 -c "import sys,json;d=json.load(sys.stdin);print('  state:',d.get('app_status',{}).get('state'));print('  url:  ',d.get('url'))"
echo "==> Done."
