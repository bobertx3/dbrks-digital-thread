# Databricks notebook source
# MAGIC %md
# MAGIC # Manufacturing domain · `mf_*`
# MAGIC As-built robot records and suture lots from the manufacturing execution system (MES), and Plant 03 sensors
# MAGIC (streamed with Zerobus in production; landed from a file here).
# MAGIC
# MAGIC | Bronze | Silver |
# MAGIC |---|---|
# MAGIC | `mf_robot_builds_bronze` | `mf_robot_builds_silver` |
# MAGIC | `mf_suture_lots_bronze` | `mf_suture_lots_silver` |
# MAGIC | `mf_plant_sensors_bronze` | `mf_plant_sensors_silver` |

# COMMAND ----------

dbutils.widgets.text("catalog", "bldemos")
dbutils.widgets.text("schema", "medtech_digital_thread")
catalog, schema = dbutils.widgets.get("catalog"), dbutils.widgets.get("schema")

from ingest import land_bronze, build_silver

# COMMAND ----------

land_bronze(spark, catalog, schema, "manufacturing", "mf_robot_builds", "MES",
            "As-built record: which component lot went into each position of each Bottava robot.")
build_silver(spark, catalog, schema, "mf_robot_builds", """
    SELECT robot_id, serial_number, position, part_number, lot_id, build_plant,
           CAST(built_day_offset AS INT) AS built_days_from_today,
           installed_hospital_id, robot_status, _ingested_at
    FROM {bronze}
""", "Bottava as-built genealogy: one row per robot and position (Arm 1–3 motors, Camera, Drive, Energy), with the component lot used.",
    columns={
        "robot_id": "Robot in the field, e.g. R-17.",
        "position": "Arm 1, Arm 2, Arm 3 (each has a VX-40 motor), Camera, Drive or Energy.",
        "lot_id": "Component lot installed in this position; joins sc_component_lots_silver.lot_id.",
        "installed_hospital_id": "Hospital where the robot is installed; joins cl_procedures_silver.hospital_id.",
    }, pk="robot_id, position")

# COMMAND ----------

land_bronze(spark, catalog, schema, "manufacturing", "mf_suture_lots", "MES",
            "Threadafix suture lots with in-line station checks.")
build_silver(spark, catalog, schema, "mf_suture_lots", """
    SELECT lot_id, line_id, plant, resin_lot_id, CAST(units AS INT) AS units,
           CAST(made_day_offset AS INT)         AS made_days_from_today,
           CAST(resin_viscosity_dl_g AS DOUBLE) AS resin_viscosity_dl_g,
           CAST(barb_depth_mm AS DOUBLE)        AS barb_depth_mm,
           CAST(tensile_strength_n AS DOUBLE)   AS tensile_strength_n,
           status,
           CAST(resin_viscosity_dl_g AS DOUBLE) < 1.52
             OR CAST(barb_depth_mm AS DOUBLE) > 0.20
             OR CAST(tensile_strength_n AS DOUBLE) < 22 AS is_out_of_spec,
           _ingested_at
    FROM {bronze}
""", "Threadafix suture lots by line, with the resin lot used and station checks (viscosity, barb depth, tensile).",
    columns={
        "resin_lot_id": "Resin lot extruded into this suture lot; joins sc_component_lots_silver.lot_id.",
        "resin_viscosity_dl_g": "Resin viscosity at extrusion (dL/g). Spec 1.52–1.68. Humidity lowers it.",
        "barb_depth_mm": "Barb depth (mm). Spec ≤ 0.20. Soft resin cuts deep barbs.",
        "tensile_strength_n": "Tensile strength (N). Spec ≥ 22.",
        "is_out_of_spec": "TRUE when any station check is out of spec.",
    }, pk="lot_id")

# COMMAND ----------

land_bronze(spark, catalog, schema, "manufacturing", "mf_plant_sensors", "Plant sensors (Zerobus)",
            "Hourly Plant 03 environment readings.")
build_silver(spark, catalog, schema, "mf_plant_sensors", """
    SELECT sensor_id, area, metric, unit,
           CAST(hours_ago AS INT)              AS hours_ago,
           CAST(value AS DOUBLE)               AS value,
           CAST(NULLIF(spec_max, '') AS DOUBLE) AS spec_max,
           CAST(value AS DOUBLE) > CAST(NULLIF(spec_max, '') AS DOUBLE) AS is_out_of_spec,
           _ingested_at
    FROM {bronze}
""", "Plant 03 (San Lorenzo, PR) hourly sensors for the last 72 hours: resin storage and extrusion room humidity, dehumidifier state, outdoor humidity.",
    columns={
        "hours_ago": "Hours before now the reading was taken (0 = this hour).",
        "spec_max": "Upper limit; resin storage and extrusion humidity must stay ≤ 40%.",
        "value": "Reading. For 'Dehumidifier running', 1 = running, 0 = tripped.",
    }, pk="sensor_id, hours_ago")
