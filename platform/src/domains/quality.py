# Databricks notebook source
# MAGIC %md
# MAGIC # Quality domain · `qa_*`
# MAGIC Quality events from the quality management system (QMS): supplier recalls, inspection failures, complaints, field actions.
# MAGIC
# MAGIC | Bronze | Silver |
# MAGIC |---|---|
# MAGIC | `qa_quality_events_bronze` | `qa_quality_events_silver` |

# COMMAND ----------

dbutils.widgets.text("catalog", "bldemos")
dbutils.widgets.text("schema", "medtech_digital_thread")
catalog, schema = dbutils.widgets.get("catalog"), dbutils.widgets.get("schema")

from ingest import land_bronze, build_silver

# COMMAND ----------

land_bronze(spark, catalog, schema, "quality", "qa_quality_events", "QMS",
            "Quality events across both products.")
build_silver(spark, catalog, schema, "qa_quality_events", """
    SELECT event_id, product, event_type, severity, lot_id, part_number, title, detail,
           CAST(opened_day_offset AS INT) AS opened_days_from_today,
           status, source_system, _ingested_at
    FROM {bronze}
""", "Quality events (supplier recall, inspection failure, equipment fault, complaint, field action) by lot.",
    columns={
        "lot_id": "Lot the event is about; joins sc_component_lots_silver or mf_suture_lots_silver.",
        "severity": "Critical, Major or Minor.",
        "opened_days_from_today": "Days from today the event was opened (0 = today).",
    }, pk="event_id")
