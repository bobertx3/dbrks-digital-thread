-- Gold · quality: quality events by product, type and severity.
-- Lineage: qa_quality_events_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.qa_quality_event_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Quality events across both products: supplier recalls, inspection failures, equipment faults, complaints and
  field actions. One source row = one event.
source: __CATALOG__.__SCHEMA__.qa_quality_events_silver
dimensions:
  - name: product
    display_name: Product
    expr: product
  - name: event_type
    display_name: Event type
    expr: event_type
    synonyms: [type, recall, complaint]
  - name: severity
    display_name: Severity
    expr: severity
  - name: status
    display_name: Status
    expr: status
  - name: lot_id
    display_name: Lot
    expr: lot_id
  - name: title
    display_name: Title
    expr: title
  - name: opened_date
    display_name: Opened on
    expr: date_add(current_date(), opened_days_from_today)
measures:
  - name: events
    display_name: Quality events
    expr: COUNT(1)
  - name: open_events
    display_name: Open events
    expr: COUNT(1) FILTER (WHERE status = 'Open')
  - name: critical_open_events
    display_name: Critical open events
    expr: COUNT(1) FILTER (WHERE status = 'Open' AND severity = 'Critical')
    synonyms: [critical alerts, urgent issues]
$$
