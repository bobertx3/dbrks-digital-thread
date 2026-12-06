# Databricks notebook source
# MAGIC %md
# MAGIC # Clinical domain · `cl_*`
# MAGIC Robotic surgeries booked over the next 14 days, from hospital operating room (OR) schedules (Delta Sharing in production).
# MAGIC
# MAGIC | Bronze | Silver |
# MAGIC |---|---|
# MAGIC | `cl_procedures_bronze` | `cl_procedures_silver` |

# COMMAND ----------

dbutils.widgets.text("catalog", "bldemos")
dbutils.widgets.text("schema", "medtech_digital_thread")
catalog, schema = dbutils.widgets.get("catalog"), dbutils.widgets.get("schema")

from ingest import land_bronze, build_silver

# COMMAND ----------

land_bronze(spark, catalog, schema, "clinical", "cl_procedures", "Hospital OR schedules (Delta Sharing)",
            "Booked robotic procedures for the next 14 days.")
build_silver(spark, catalog, schema, "cl_procedures", """
    SELECT procedure_id, robot_id, hospital_id, hospital_name, city, state,
           CAST(latitude AS DOUBLE) AS latitude, CAST(longitude AS DOUBLE) AS longitude,
           procedure_type,
           CAST(scheduled_day_offset AS INT) AS scheduled_days_from_today,
           status, _ingested_at
    FROM {bronze}
""", "Robotic surgeries booked on each Bottava robot for the next 14 days, by hospital.",
    columns={
        "robot_id": "Robot booked for the surgery; joins mf_robot_builds_silver.robot_id.",
        "scheduled_days_from_today": "Days from today the surgery is booked (0 = today, 13 = last day of the 2-week window).",
    }, pk="procedure_id")
