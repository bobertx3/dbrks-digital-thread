-- Gold · distribution: shipments by mode and lane.
-- Lineage: ds_shipments_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.ds_shipment_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Shipments by lot, mode and lane: suture lots to hospitals and inbound robot parts. Dates are relative to today.
source: __CATALOG__.__SCHEMA__.ds_shipments_silver
dimensions:
  - name: product
    display_name: Product
    expr: product
  - name: mode
    display_name: Mode
    expr: mode
    synonyms: [transport mode, ocean, air, truck]
  - name: origin
    display_name: Origin
    expr: origin
  - name: destination
    display_name: Destination
    expr: destination
  - name: status
    display_name: Status
    expr: status
  - name: lot_id
    display_name: Lot
    expr: lot_id
  - name: ship_date
    display_name: Ship date
    expr: date_add(current_date(), ship_days_from_today)
  - name: arrival_date
    display_name: Arrival date
    expr: date_add(current_date(), arrival_days_from_today)
measures:
  - name: shipments
    display_name: Shipments
    expr: COUNT(1)
  - name: avg_transit_days
    display_name: Avg transit days
    expr: AVG(transit_days)
  - name: max_transit_days
    display_name: Max transit days
    expr: MAX(transit_days)
  - name: shipments_open
    display_name: Open shipments
    expr: COUNT(1) FILTER (WHERE status <> 'Delivered')
$$
