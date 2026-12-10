-- Gold · manufacturing: suture lot quality by line, joined to the resin lot.
-- Lineage: mf_suture_lots_silver + sc_component_lots_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.mf_line_quality_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Threadafix suture lot quality at Plant 03 by line, with the resin lot each lot was made from and the
  viscosity the supplier shipped it at. One source row = one suture lot of 2,400 sutures.
source: |
  SELECT s.lot_id, s.line_id, s.resin_lot_id, s.units, s.made_days_from_today,
         date_add(current_date(), s.made_days_from_today) AS made_date,
         s.resin_viscosity_dl_g, s.barb_depth_mm, s.tensile_strength_n, s.status, s.is_out_of_spec,
         r.supplier AS resin_supplier, r.receipt_viscosity_dl_g
  FROM __CATALOG__.__SCHEMA__.mf_suture_lots_silver s
  LEFT JOIN __CATALOG__.__SCHEMA__.sc_component_lots_silver r ON s.resin_lot_id = r.lot_id
dimensions:
  - name: line_id
    display_name: Line
    expr: line_id
  - name: lot_id
    display_name: Suture lot
    expr: lot_id
    synonyms: [lot, batch]
  - name: resin_lot_id
    display_name: Resin lot
    expr: resin_lot_id
  - name: status
    display_name: Lot status
    expr: status
  - name: made_date
    display_name: Made on
    expr: made_date
  - name: days_from_today
    display_name: Days from today
    expr: made_days_from_today
  - name: is_out_of_spec
    display_name: Out of spec
    expr: is_out_of_spec
measures:
  - name: lots_made
    display_name: Lots made
    expr: COUNT(1)
  - name: units_made
    display_name: Sutures made
    expr: SUM(units)
  - name: units_out_of_spec
    display_name: Weak sutures
    expr: SUM(units) FILTER (WHERE is_out_of_spec)
    synonyms: [weak sutures, out of spec units, scrap]
  - name: avg_viscosity
    display_name: Avg resin viscosity (dL/g)
    expr: AVG(resin_viscosity_dl_g)
  - name: avg_receipt_viscosity
    display_name: Avg viscosity at receipt (dL/g)
    expr: AVG(receipt_viscosity_dl_g)
  - name: min_tensile
    display_name: Min tensile (N)
    expr: MIN(tensile_strength_n)
$$
