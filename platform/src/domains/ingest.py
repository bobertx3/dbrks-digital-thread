"""Shared bronze → silver helpers for the domain notebooks.

Bronze: the source file landed as-is (all strings) plus ingest metadata.
Silver: typed, renamed, documented — built with SQL from bronze so Unity Catalog
records the lineage bronze → silver → gold.
"""
from __future__ import annotations

import os
from pathlib import Path

import pandas as pd
from pyspark.sql import functions as F

RAW = Path(os.getcwd()).parent / "data" / "raw"  # notebooks live in src/domains


def land_bronze(spark, catalog: str, schema: str, domain: str, entity: str, source_system: str, comment: str) -> str:
    """Land raw/<domain>/<entity>.csv as <entity>_bronze. Returns the table name."""
    spark.sql(f"CREATE SCHEMA IF NOT EXISTS {catalog}.{schema}")
    path = RAW / domain / f"{entity}.csv"
    pdf = pd.read_csv(path, dtype=str, keep_default_na=False)
    df = (spark.createDataFrame(pdf)
          .withColumn("_source_system", F.lit(source_system))
          .withColumn("_source_file", F.lit(f"{domain}/{entity}.csv"))
          .withColumn("_ingested_at", F.current_timestamp()))
    table = f"{catalog}.{schema}.{entity}_bronze"
    df.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable(table)
    spark.sql(f"COMMENT ON TABLE {table} IS {sql_str('Bronze · raw ' + source_system + ' feed, landed as-is. ' + comment)}")
    print(f"bronze  {table}  {df.count()} rows")
    return table


def build_silver(spark, catalog: str, schema: str, entity: str, select_sql: str, comment: str,
                 columns: dict[str, str] | None = None, pk: str | None = None) -> str:
    """CREATE OR REPLACE <entity>_silver AS <select_sql> (use {bronze} for the source)."""
    bronze = f"{catalog}.{schema}.{entity}_bronze"
    table = f"{catalog}.{schema}.{entity}_silver"
    spark.sql(f"CREATE OR REPLACE TABLE {table} COMMENT {sql_str('Silver · ' + comment)} AS "
              + select_sql.format(bronze=bronze))
    for col, text in (columns or {}).items():
        spark.sql(f"ALTER TABLE {table} ALTER COLUMN {col} COMMENT {sql_str(text)}")
    if pk:
        for col in pk.split(","):
            spark.sql(f"ALTER TABLE {table} ALTER COLUMN {col.strip()} SET NOT NULL")
        spark.sql(f"ALTER TABLE {table} ADD CONSTRAINT {entity}_pk PRIMARY KEY ({pk}) RELY")
    n = spark.table(table).count()
    print(f"silver  {table}  {n} rows")
    return table


def sql_str(s: str) -> str:
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"
