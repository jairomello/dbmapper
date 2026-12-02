# Spec Delta

## MODIFIED Requirements

### Requirement: Canvas toolbar
The diagram view MUST expose a toolbar with zoom in, zoom out, fit-to-view,
create table, create relationship, automatic layout and PNG/SVG export actions.
It MUST NOT expose separate `Selecionar` or `Mover` mode buttons. A `VIEWER`
MUST see only navigation, zoom, fit and export actions. Toolbar controls MUST
have accessible labels.

#### Scenario: Select mode is the default
- **WHEN** the diagram opens and an editor clicks a table card
- **THEN** the table is selected and can be moved by dragging without changing tools

#### Scenario: Pan mode does not select
- **WHEN** an editor drags an empty area of the canvas
- **THEN** the viewport pans without changing the selected item

#### Scenario: Viewer sees no editing controls
- **WHEN** a `VIEWER` opens the diagram
- **THEN** create table, create relationship and automatic layout are not rendered
- **AND** zoom, fit and export remain available

### Requirement: Clear the selection from the canvas
Clicking an empty area of the diagram pane MUST clear the current table or
column selection by returning to the database root selection. The cards MUST
lose their highlight, the semantic tree MUST highlight the database row, and,
in the workspace diagram mode, the item panel MUST close. An editor MUST be
able to drag a table from its body to move it; dragging empty canvas MUST pan
the viewport. Both gestures MUST remain unavailable to a `VIEWER`.

#### Scenario: Empty canvas click clears the table selection
- **WHEN** a table is selected and the user clicks an empty part of the canvas
- **THEN** the table card is no longer highlighted
- **AND** the selection returns to the project database
- **AND** the item panel closes

#### Scenario: Dragging starts from the card header
- **WHEN** an editor presses and drags a table card outside its interactive controls
- **THEN** the card moves and its new position is persisted
- **AND** its connected edges remain attached and are recalculated during the drag

#### Scenario: Dragging empty canvas pans
- **WHEN** an editor presses and drags an empty canvas area
- **THEN** the viewport pans and table positions remain unchanged

#### Scenario: Viewer cannot drag
- **WHEN** a `VIEWER` drags a table card
- **THEN** no position or layout write happens

## ADDED Requirements

### Requirement: Connection points stay attached during table movement
Each table MUST provide at least three candidate connection points on every side.
Relationship edges MUST remain attached to a point on each endpoint table and
reselect the best pair as tables move or resize; points are visible only during
that manipulation.

#### Scenario: Points appear while moving a table
- **WHEN** an editor drags or resizes a table
- **THEN** its connection points are visible while connected edges recalculate
- **AND** the points are hidden again when the gesture ends

#### Scenario: Edge endpoints are recalculated
- **WHEN** a connected table is moved or resized
- **THEN** each edge endpoint remains attached to a connection point on its table
- **AND** the selected pair favors a short, outward-facing route

#### Scenario: Removing an endpoint table cannot orphan an edge
- **WHEN** a table with relationships is removed from the diagram
- **THEN** its incident edges are removed or updated with the model
- **AND** no edge endpoint remains unattached

### Requirement: Canvas keyboard shortcuts
The canvas MUST let an editor clear selection with `Esc` and request deletion of
the selected table with `Delete`; deletion MUST require confirmation and use the
existing model-editing flow.

#### Scenario: Escape clears selection
- **WHEN** an editor presses `Esc` while a table is selected
- **THEN** the selection returns to the database root and transient canvas modes close

#### Scenario: Delete asks for confirmation
- **WHEN** an editor presses `Delete` while a table is selected
- **THEN** the existing table-deletion confirmation is shown
- **AND** canceling it leaves the table and layout unchanged

## REMOVED Requirements

### Requirement: Temporary pan mode with Ctrl
**Reason**: Pan is now a direct gesture on empty canvas, while `Ctrl` + wheel is
reserved for cursor-centered zoom.
**Migration**: Drag empty canvas to pan; use `Ctrl` + wheel to zoom. Table
movement is available by dragging a table card.

### Requirement: Temporary pan mode feedback
**Reason**: The separate `Mover` toolbar state and temporary Ctrl-pan feedback
are removed with the tool modes.
**Migration**: The canvas uses direct drag gestures and cursor feedback instead
of a pressed `Mover` state.
