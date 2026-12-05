# Databricks notebook source
# MAGIC %md
# MAGIC # Distribution domain · `ds_*`
# MAGIC Shipments from the warehouse and transport systems: finished suture lots to hospitals, and inbound parts.
# MAGIC
# MAGIC | Bronze | Silver |
# MAGIC |---|---|
# MAGIC | `ds_shipments_bronze` | `ds_shipments_silver` |

# COMMAND ----------

dbutils.widgets.text("catalog", "bldemos")
dbutils.widgets.text("schema", "medtech_digital_thread")
catalog, schema = dbutils.widgets.get("catalog"), dbutils.widgets.get("schema")

from ingest import land_bronze, build_silver

# COMMAND ----------

land_bronze(spark, catalog, schema, "distribution", "ds_shipments", "Transport management system",
            "Outbound and inbound shipments by lot.")
build_silver(spark, catalog, schema, "ds_shipments", """
    SELECT shipment_id, lot_id, product, mode, origin, destination,
           CAST(ship_day_offset AS INT) AS ship_days_from_today,
           CAST(transit_days AS INT)    AS transit_days,
           CAST(ship_day_offset AS INT) + CAST(transit_days AS INT) AS arrival_days_from_today,
           status, NULLIF(note, '') AS note, _ingested_at
    FROM {bronze}
""", "Shipments by lot: suture lots from Plant 03 and Memphis DC to hospitals, and inbound robot parts.",
    columns={
        "lot_id": "Lot on the shipment; joins mf_suture_lots_silver.lot_id or sc_component_lots_silver.lot_id.",
        "ship_days_from_today": "Days from today the shipment left (negative) or leaves (positive).",
        "arrival_days_from_today": "Days from today the shipment arrives.",
        "status": "Scheduled, In transit or Delivered.",
    }, pk="shipment_id")
