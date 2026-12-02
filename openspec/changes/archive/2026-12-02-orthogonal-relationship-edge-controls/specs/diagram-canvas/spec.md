# Spec Delta

## ADDED Requirements

### Requirement: Relationship edges use orthogonal routes
Relationship edges MUST use straight horizontal and vertical segments with
square bends, keeping their endpoints attached to the selected connection points.

#### Scenario: Edge route has no curves
- **WHEN** a relationship is rendered between two table cards
- **THEN** its path consists only of horizontal and vertical segments
- **AND** its corners are not rounded

### Requirement: Relationship edge can be selected and adjusted
Clicking a relationship edge MUST select and emphasize it. An editor MUST be
able to drag the bend control on the selected edge to adjust its route; the edge
MUST NOT show a delete button.

#### Scenario: Selected edge exposes a bend control
- **WHEN** an editor selects a relationship edge
- **THEN** the edge is emphasized and one bend control is shown on its route

#### Scenario: Dragging the bend control updates the route
- **WHEN** an editor drags the selected edge's bend control
- **THEN** the bend moves with the pointer and the edge remains attached to both tables

#### Scenario: Viewer cannot adjust an edge
- **WHEN** a `VIEWER` selects a relationship edge
- **THEN** no bend control is shown and dragging does not change the route
