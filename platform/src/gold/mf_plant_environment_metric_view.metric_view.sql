-- Gold · manufacturing: Plant 03 environment, hourly.
-- Lineage: mf_plant_sensors_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.mf_plant_environment_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Plant 03 (San Lorenzo, PR) hourly sensor readings for the last 72 hours. Resin storage and extrusion
  room humidity must stay at or below 40%; moisture lowers resin viscosity.
source: __CATALOG__.__SCHEMA__.mf_plant_sensors_silver
dimensions:
  - name: area
    display_name: Area
    expr: area
    synonyms: [room, location]
  - name: metric
    display_name: Metric
    expr: metric
  - name: sensor_id
    display_name: Sensor
    expr: sensor_id
  - name: hours_ago
    display_name: Hours ago
    expr: hours_ago
  - name: reading_hour
    display_name: Reading hour
    expr: date_trunc('HOUR', current_timestamp() - make_interval(0, 0, 0, 0, hours_ago, 0, 0))
measures:
  - name: avg_value
    display_name: Avg reading
    expr: AVG(value)
  - name: max_value
    display_name: Max reading
    expr: MAX(value)
  - name: hours_out_of_spec
    display_name: Hours out of spec
    expr: COUNT(1) FILTER (WHERE is_out_of_spec)
    synonyms: [hours above limit, excursion hours]
$$
