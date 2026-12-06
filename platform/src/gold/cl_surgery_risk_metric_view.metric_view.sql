-- Gold · clinical: surgeries booked on robots that carry a recalled part.
-- Lineage: cl_procedures_silver + mf_robot_builds_silver + sc_component_lots_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.cl_surgery_risk_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Robotic surgeries booked over the next 14 days, flagged when the robot carries a recalled component.
  One source row = one booked surgery. Dates are relative to today.
source: |
  SELECT p.procedure_id, p.robot_id, p.hospital_id, p.hospital_name, p.city, p.state, p.procedure_type,
         p.scheduled_days_from_today, date_add(current_date(), p.scheduled_days_from_today) AS scheduled_date,
         r.recalled_lot_id, r.recalled_position, r.recalled_lot_id IS NOT NULL AS has_recalled_part
  FROM __CATALOG__.__SCHEMA__.cl_procedures_silver p
  LEFT JOIN (
    SELECT b.robot_id, min(b.lot_id) AS recalled_lot_id, min(b.position) AS recalled_position
    FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver b
    JOIN __CATALOG__.__SCHEMA__.sc_component_lots_silver l ON b.lot_id = l.lot_id
    WHERE l.is_recalled
    GROUP BY b.robot_id
  ) r ON p.robot_id = r.robot_id
dimensions:
  - name: robot_id
    display_name: Robot
    expr: robot_id
    synonyms: [robot, system]
  - name: hospital_name
    display_name: Hospital
    expr: hospital_name
    synonyms: [site, customer, account]
  - name: city
    display_name: City
    expr: city
  - name: procedure_type
    display_name: Procedure
    expr: procedure_type
    synonyms: [surgery type]
  - name: scheduled_date
    display_name: Scheduled date
    expr: scheduled_date
  - name: days_from_today
    display_name: Days from today
    expr: scheduled_days_from_today
    comment: "0 = today, 13 = last day of the 2-week window."
  - name: has_recalled_part
    display_name: Robot has a recalled part
    expr: has_recalled_part
    synonyms: [at risk, affected]
  - name: recalled_lot_id
    display_name: Recalled lot
    expr: recalled_lot_id
measures:
  - name: surgeries_booked
    display_name: Surgeries booked
    expr: COUNT(1)
    synonyms: [procedures, cases, bookings]
  - name: surgeries_at_risk
    display_name: Surgeries at risk
    expr: COUNT(1) FILTER (WHERE has_recalled_part)
    synonyms: [affected surgeries, surgeries on a recalled part]
  - name: robots_booked
    display_name: Robots booked
    expr: COUNT(DISTINCT robot_id)
  - name: hospitals_at_risk
    display_name: Hospitals at risk
    expr: COUNT(DISTINCT hospital_name) FILTER (WHERE has_recalled_part)
  - name: first_surgery_at_risk_days
    display_name: Days to first surgery at risk
    expr: MIN(scheduled_days_from_today) FILTER (WHERE has_recalled_part)
    synonyms: [first surgery, time to first surgery]
$$
