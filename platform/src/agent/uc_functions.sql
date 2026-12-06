-- Unity Catalog functions the Digital Thread agent calls as governed tools.
-- __CATALOG__ / __SCHEMA__ are replaced at deploy time. Statements are separated by a line with only ";;".

CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.get_open_quality_events()
RETURNS TABLE (event_id STRING, product STRING, event_type STRING, severity STRING, lot_id STRING,
               part_number STRING, title STRING, detail STRING, opened_days_from_today INT)
COMMENT 'Open quality events across both products (supplier recalls, inspection failures, equipment faults), most severe first. Start here to find what needs attention.'
RETURN
  SELECT event_id, product, event_type, severity, lot_id, part_number, title, detail, opened_days_from_today
  FROM __CATALOG__.__SCHEMA__.qa_quality_events_silver
  WHERE status = 'Open'
  ORDER BY CASE severity WHEN 'Critical' THEN 0 WHEN 'Major' THEN 1 ELSE 2 END, opened_days_from_today DESC
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.trace_lineage(
  p_lot_id STRING COMMENT 'A component lot (e.g. Lot-552), resin lot (e.g. Lot-318) or suture lot (e.g. Lot-891).')
RETURNS TABLE (stage STRING, node STRING, detail STRING)
COMMENT 'Follows the digital thread forward from a lot: supplier → where it was built in → where it is now → what is booked or shipping. Works for robot component lots and suture/resin lots.'
RETURN
  -- supply: the lot itself
  SELECT 'Supply' AS stage, l.lot_id AS node,
         concat(l.part_name, ' · ', l.supplier, ' (', l.supplier_site, ') · ', l.supplier_status,
                coalesce(concat(' · viscosity at receipt ', cast(l.receipt_viscosity_dl_g AS STRING), ' dL/g'), '')) AS detail
  FROM __CATALOG__.__SCHEMA__.sc_component_lots_silver l
  WHERE l.lot_id = p_lot_id
     OR l.lot_id IN (SELECT resin_lot_id FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver WHERE lot_id = p_lot_id)
  UNION ALL
  -- make: robots/positions built with this component lot
  SELECT 'Make', concat(b.robot_id, ' · ', b.position), concat(b.serial_number, ' · built at ', b.build_plant)
  FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver b WHERE b.lot_id = p_lot_id
  UNION ALL
  -- make: suture lots extruded from this resin lot, or the suture lot itself
  SELECT 'Make', s.lot_id, concat(s.line_id, ' · ', s.units, ' sutures · ', s.status, ' · resin ', s.resin_lot_id)
  FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver s WHERE s.resin_lot_id = p_lot_id OR s.lot_id = p_lot_id
  UNION ALL
  -- distribution: shipments of the lot (or of suture lots made from it)
  SELECT 'Distribution', d.shipment_id,
         concat(d.mode, ' · ', d.origin, ' → ', d.destination, ' · ', d.status, ' · leaves in ', d.ship_days_from_today, ' day(s)',
                coalesce(concat(' · ', d.note), ''))
  FROM __CATALOG__.__SCHEMA__.ds_shipments_silver d
  WHERE d.lot_id = p_lot_id
     OR d.lot_id IN (SELECT lot_id FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver WHERE resin_lot_id = p_lot_id)
  UNION ALL
  -- clinical: robots carrying the lot → their hospital and surgeries in the next 14 days
  SELECT 'Clinical', concat(p.robot_id, ' · ', first(p.hospital_name), ', ', first(p.city)),
         concat(count(1), ' surgeries booked in the next 14 days · first in ', min(p.scheduled_days_from_today), ' days')
  FROM __CATALOG__.__SCHEMA__.cl_procedures_silver p
  WHERE p.robot_id IN (SELECT robot_id FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver WHERE lot_id = p_lot_id)
  GROUP BY p.robot_id
  UNION ALL
  -- quality: events on the lot
  SELECT 'Quality', q.event_id, concat(q.severity, ' · ', q.title, ' · ', q.status)
  FROM __CATALOG__.__SCHEMA__.qa_quality_events_silver q
  WHERE q.lot_id = p_lot_id
     OR q.lot_id IN (SELECT resin_lot_id FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver WHERE lot_id = p_lot_id)
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.get_surgeries(
  p_robot_id STRING COMMENT 'Robot ID, e.g. R-17.')
RETURNS TABLE (days_from_today INT, surgeries BIGINT, hospital STRING, procedures STRING)
COMMENT 'Surgeries booked on one robot over the next 14 days, by day.'
RETURN
  SELECT scheduled_days_from_today, count(1), first(hospital_name), array_join(array_distinct(collect_list(procedure_type)), ', ')
  FROM __CATALOG__.__SCHEMA__.cl_procedures_silver
  WHERE robot_id = p_robot_id
  GROUP BY scheduled_days_from_today
  ORDER BY scheduled_days_from_today
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.get_spare_inventory(
  p_part_number STRING COMMENT 'Part number, e.g. VX-40 (arm motor) or PDO-R (suture resin).')
RETURNS TABLE (site_name STRING, city STRING, country STRING, qty_on_hand INT, condition STRING,
               ship_mode STRING, route STRING, transit_days INT, freight_cost_usd INT)
COMMENT 'Spare stock of a part at every site, with the lane to the field, transit days (at today''s conditions) and freight cost. Sites with stock first, fastest first.'
RETURN
  SELECT site_name, city, country, qty_on_hand, condition, ship_mode, route, transit_days, freight_cost_usd
  FROM __CATALOG__.__SCHEMA__.sc_spare_inventory_silver
  WHERE part_number = p_part_number
  ORDER BY qty_on_hand = 0, transit_days
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.check_line_spec(
  p_lot_id STRING COMMENT 'Suture lot, e.g. Lot-891.')
RETURNS TABLE (lot_id STRING, line_id STRING, resin_lot_id STRING, check_name STRING, value DOUBLE, spec STRING, in_spec BOOLEAN)
COMMENT 'Station checks for one suture lot against spec: resin viscosity, barb depth, tensile strength.'
RETURN
  SELECT lot_id, line_id, resin_lot_id, c.name, c.value, c.spec, c.ok
  FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver
  LATERAL VIEW inline(array(
    named_struct('name', 'Resin viscosity (dL/g)', 'value', resin_viscosity_dl_g, 'spec', '1.52–1.68', 'ok', resin_viscosity_dl_g BETWEEN 1.52 AND 1.68),
    named_struct('name', 'Barb depth (mm)', 'value', barb_depth_mm, 'spec', '≤ 0.20', 'ok', barb_depth_mm <= 0.20),
    named_struct('name', 'Tensile strength (N)', 'value', tensile_strength_n, 'spec', '≥ 22', 'ok', tensile_strength_n >= 22)
  )) c
  WHERE lot_id = p_lot_id
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.plant_sensors(
  p_hours INT COMMENT 'How many hours back to look, e.g. 72.')
RETURNS TABLE (sensor_id STRING, area STRING, metric STRING, latest DOUBLE, max_value DOUBLE, min_value DOUBLE,
               spec_max DOUBLE, hours_out_of_spec BIGINT, first_out_hours_ago INT, last_out_hours_ago INT)
COMMENT 'Plant 03 (San Lorenzo, PR) sensors summarised over the last p_hours: resin storage and extrusion humidity (limit 40%), dehumidifier running (1) or tripped (0), outdoor humidity.'
RETURN
  SELECT sensor_id, first(area), first(metric),
         max_by(value, -hours_ago), max(value), min(value), first(spec_max),
         count_if(is_out_of_spec OR (metric = 'Dehumidifier running' AND value = 0)),
         max(CASE WHEN is_out_of_spec OR (metric = 'Dehumidifier running' AND value = 0) THEN hours_ago END),
         min(CASE WHEN is_out_of_spec OR (metric = 'Dehumidifier running' AND value = 0) THEN hours_ago END)
  FROM __CATALOG__.__SCHEMA__.mf_plant_sensors_silver
  WHERE hours_ago <= p_hours
  GROUP BY sensor_id
;;
-- One-call briefings: everything an agent needs for its story in a single governed call (keeps the agent fast).
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.recall_briefing()
RETURNS TABLE (section STRING, item STRING, detail STRING)
COMMENT 'Supply Chain Agent briefing for open supplier recalls, in one call: the recall, every robot and arm carrying the recalled lot (and the arms on those robots that are not affected), surgeries booked on them in the next 14 days, and replacement stock by site with transit days and freight cost.'
RETURN
  WITH recall AS (
    SELECT event_id, lot_id, part_number, title, detail FROM __CATALOG__.__SCHEMA__.qa_quality_events_silver
    WHERE status = 'Open' AND event_type = 'Supplier recall'),
  hit AS (
    SELECT b.* FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver b JOIN recall r ON b.lot_id = r.lot_id)
  SELECT 'Recall' AS section, concat(r.event_id, ' · ', r.lot_id, ' · ', r.part_number) AS item, concat(r.title, '. ', r.detail) AS detail
  FROM recall r
  UNION ALL
  SELECT 'Affected', concat(h.robot_id, ' · ', h.position), concat('Recalled ', h.part_number, ' ', h.lot_id, ' · ', h.serial_number)
  FROM hit h
  UNION ALL
  SELECT 'Not affected', concat(b.robot_id, ' · ', b.position), concat(b.part_number, ' from ', b.lot_id, ' (not recalled)')
  FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver b
  WHERE b.robot_id IN (SELECT robot_id FROM hit) AND b.part_number IN (SELECT part_number FROM recall)
    AND b.lot_id NOT IN (SELECT lot_id FROM recall)
  UNION ALL
  SELECT 'Surgeries', concat(p.robot_id, ' · ', first(p.hospital_name), ', ', first(p.city)),
         concat(count(1), ' surgeries in the next 14 days · first in ', min(p.scheduled_days_from_today), ' days')
  FROM __CATALOG__.__SCHEMA__.cl_procedures_silver p
  WHERE p.robot_id IN (SELECT robot_id FROM hit)
  GROUP BY p.robot_id
  UNION ALL
  SELECT 'Replacement', concat(s.site_name, ' · ', s.city, ', ', s.country),
         concat(s.qty_on_hand, ' ', s.condition, ' · ', s.ship_mode, ' · ', s.transit_days, ' days · $', s.freight_cost_usd, ' freight')
  FROM __CATALOG__.__SCHEMA__.sc_spare_inventory_silver s
  WHERE s.part_number IN (SELECT part_number FROM recall) AND s.qty_on_hand > 0
;;
CREATE OR REPLACE FUNCTION __CATALOG__.__SCHEMA__.lot_briefing(
  p_lot_id STRING COMMENT 'Suture lot, e.g. Lot-891.')
RETURNS TABLE (section STRING, item STRING, detail STRING)
COMMENT 'Quality Agent briefing for one suture lot, in one call: station checks against spec, the resin lot and its viscosity at receipt, Plant 03 sensors out of spec in the last 72 hours (humidity, dehumidifier), where the lot ships and open quality events.'
RETURN
  SELECT 'Spec' AS section, c.check_name AS item,
         concat(cast(c.value AS STRING), ' vs ', c.spec, CASE WHEN c.in_spec THEN ' · in spec' ELSE ' · OUT OF SPEC' END) AS detail
  FROM __CATALOG__.__SCHEMA__.check_line_spec(p_lot_id) c
  UNION ALL
  SELECT t.stage, t.node, t.detail FROM __CATALOG__.__SCHEMA__.trace_lineage(p_lot_id) t
  UNION ALL
  SELECT 'Sensors', concat(s.area, ' · ', s.metric),
         concat('max ', cast(s.max_value AS STRING), coalesce(concat(' (limit ', cast(s.spec_max AS STRING), ')'), ''),
                ' · ', s.hours_out_of_spec, ' hours out of spec · from ', s.first_out_hours_ago, ' to ', s.last_out_hours_ago, ' hours ago')
  FROM __CATALOG__.__SCHEMA__.plant_sensors(72) s
  WHERE s.hours_out_of_spec > 0
