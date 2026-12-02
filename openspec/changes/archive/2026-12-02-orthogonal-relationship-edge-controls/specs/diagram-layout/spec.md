# Spec Delta

## MODIFIED Requirements

### Requirement: Layout endpoints
The API MUST expose `GET /api/projects/:id/diagram` returning the saved layout
document `{ projectId, zones, layouts }` — one `layouts` entry per zone with
its `positions`, `edgeBends`, `viewport` and `zoom` — and `PUT /api/projects/:id/diagram`
replacing it. `edgeBends` maps stable relationship edge keys to their adjusted
bend axis and coordinate. The PUT accepts that zone document or the legacy flat
layout (`positions`, `viewport`, `zoom`), which is stored as zone `Principal`.
An unknown project MUST return `404` with the standard error envelope and change
nothing. Documents without `edgeBends` MUST remain valid.

#### Scenario: Save and read back

- **WHEN** a `MEMBER` PUTs a layout and then GETs it
- **THEN** the response carries exactly the positions, edge bends, viewport and zoom that were sent, inside the `layouts` entry of their zone

#### Scenario: Legacy flat layout is accepted

- **WHEN** a `MEMBER` PUTs the flat document without `zones` and then GETs it
- **THEN** the layout is stored for zone `Principal` and `zones` lists `Principal` holding every table of the model

#### Scenario: Unknown project is rejected

- **WHEN** either endpoint is called with a project id that does not exist
- **THEN** the response is `404` with the standard error envelope and no row is written

#### Scenario: Legacy documents without edge bends are accepted

- **WHEN** a saved layout document omits `edgeBends`
- **THEN** it is accepted and edges use their deterministic default bend positions

### Requirement: Edge bends are persisted per zone
Adjusted relationship bend positions MUST be stored independently in each zone
and restored when that zone is opened. Bend entries for relationships absent
from the current model MUST be ignored.

#### Scenario: Bend positions round-trip
- **WHEN** a `MEMBER` adjusts and saves an edge bend in a zone
- **THEN** reopening that zone restores the adjusted bend

#### Scenario: Bend positions are independent between zones
- **WHEN** the same relationship has different bend positions in two zones
- **THEN** each zone restores its own bend position

#### Scenario: Stale edge bend is ignored
- **WHEN** a saved layout contains a bend for a relationship no longer in the model
- **THEN** the layout opens without error and the stale bend is ignored
