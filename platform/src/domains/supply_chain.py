# Databricks notebook source
# MAGIC %md
# MAGIC # Supply chain domain · `sc_*`
# MAGIC Component and resin lots from the enterprise resource planning (ERP) system, and spare-part stock by site.
# MAGIC
# MAGIC | Bronze | Silver |
# MAGIC |---|---|
# MAGIC | `sc_component_lots_bronze` | `sc_component_lots_silver` |
# MAGIC | `sc_spare_inventory_bronze` | `sc_spare_inventory_silver` |

# COMMAND ----------

dbutils.widgets.text("catalog", "bldemos")
dbutils.widgets.text("schema", "medtech_digital_thread")
catalog, schema = dbutils.widgets.get("catalog"), dbutils.widgets.get("schema")

from ingest import land_bronze, build_silver

# COMMAND ----------

land_bronze(spark, catalog, schema, "supply_chain", "sc_component_lots", "SAP ERP",
            "Purchased component and resin lots, one row per supplier lot.")
build_silver(spark, catalog, schema, "sc_component_lots", """
    SELECT lot_id, part_number, part_name, product, supplier, supplier_site,
           CAST(received_day_offset AS INT)                 AS received_days_from_today,
           CAST(quantity AS INT)                            AS quantity,
           CAST(NULLIF(receipt_viscosity_dl_g, '') AS DOUBLE) AS receipt_viscosity_dl_g,
           supplier_status,
           supplier_status = 'Recalled'                     AS is_recalled,
           _ingested_at
    FROM {bronze}
""", "Supplier lots for every purchased part, with the supplier's current status (Released, Recalled, In transit, Ordered).",
    columns={
        "lot_id": "Supplier lot, e.g. Lot-552 (VX-40 motors) or Lot-318 (PDO resin).",
        "part_number": "VX-40 = arm servo motor; PDO-R = absorbable suture resin.",
        "received_days_from_today": "Days from today the lot was (negative) or will be (positive) received.",
        "receipt_viscosity_dl_g": "Resin intrinsic viscosity measured by the supplier at shipment (dL/g). Spec 1.52–1.68.",
        "is_recalled": "TRUE when the supplier has recalled the lot.",
    }, pk="lot_id")

# COMMAND ----------

land_bronze(spark, catalog, schema, "supply_chain", "sc_spare_inventory", "SAP ERP",
            "Spare-part stock on hand by site, with the fastest lane to Chicago.")
build_silver(spark, catalog, schema, "sc_spare_inventory", """
    SELECT site_id, site_name, city, country,
           CAST(latitude AS DOUBLE) AS latitude, CAST(longitude AS DOUBLE) AS longitude,
           part_number, CAST(qty_on_hand AS INT) AS qty_on_hand, condition,
           ship_mode, route, CAST(transit_days AS INT) AS transit_days,
           CAST(freight_cost_usd AS INT) AS freight_cost_usd,
           _ingested_at
    FROM {bronze}
""", "Spare parts on hand by site and part, with ship mode, route, transit days and freight cost to the field.",
    columns={
        "condition": "New, Certified spare (refurbished and certified for clinical use) or Quarantined.",
        "transit_days": "Door-to-door days to the field site on the listed route, at today's conditions.",
        "freight_cost_usd": "Freight cost for one unit on this lane (USD).",
    }, pk="site_id, part_number")
