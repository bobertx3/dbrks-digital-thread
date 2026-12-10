-- Gold · supply chain: which robots carry a recalled component lot.
-- Lineage: sc_component_lots_silver + mf_robot_builds_silver → this view.
CREATE OR REPLACE VIEW __CATALOG__.__SCHEMA__.sc_recall_exposure_metric_view
WITH METRICS LANGUAGE YAML AS $$
version: 1.1
comment: >-
  Recall exposure across the installed Bottava fleet. One source row = one component installed in one
  robot position (Arm 1-3 VX-40 motors, Camera, Drive, Energy), joined to the supplier lot it came from.
  Answers: which robots and which arms carry a recalled lot?
source: |
  SELECT b.robot_id, b.serial_number, b.position, b.part_number, b.lot_id, b.build_plant,
         b.installed_hospital_id, l.part_name, l.supplier, l.supplier_site, l.supplier_status, l.is_recalled
  FROM __CATALOG__.__SCHEMA__.mf_robot_builds_silver b
  JOIN __CATALOG__.__SCHEMA__.sc_component_lots_silver l ON b.lot_id = l.lot_id
dimensions:
  - name: robot_id
    display_name: Robot
    expr: robot_id
    synonyms: [robot, system, unit]
  - name: position
    display_name: Position
    expr: position
    comment: "Arm 1, Arm 2, Arm 3, Camera, Drive or Energy. Each arm has one VX-40 motor."
    synonyms: [arm, slot]
  - name: part_number
    display_name: Part number
    expr: part_number
    synonyms: [part, component]
  - name: lot_id
    display_name: Component lot
    expr: lot_id
    synonyms: [lot, supplier lot]
  - name: supplier
    display_name: Supplier
    expr: supplier
  - name: supplier_status
    display_name: Supplier status
    expr: supplier_status
    synonyms: [recall status]
  - name: is_recalled
    display_name: Recalled
    expr: is_recalled
  - name: installed_hospital_id
    display_name: Hospital ID
    expr: installed_hospital_id
measures:
  - name: robots_in_service
    display_name: Robots in service
    expr: COUNT(DISTINCT robot_id)
    synonyms: [fleet size, installed robots]
  - name: robots_affected
    display_name: Robots with a recalled part
    expr: COUNT(DISTINCT robot_id) FILTER (WHERE is_recalled)
    synonyms: [affected robots, robots at risk]
  - name: positions_affected
    display_name: Positions with a recalled part
    expr: COUNT(1) FILTER (WHERE is_recalled)
    synonyms: [affected arms, recalled motors installed]
  - name: components_installed
    display_name: Components installed
    expr: COUNT(1)
$$
