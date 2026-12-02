## MODIFIED Requirements

### Requirement: Collapsible relationship sections

Each table card MUST expose its relationships in one collapsible section labelled “Chaves estrangeiras”. The section MUST start collapsed whenever a card is mounted, and its expanded/collapsed state MUST be reflected accessibly. All foreign-key relationships, including those crossing zones, MUST be represented in the section.

#### Scenario: Collapsing the foreign keys

- **WHEN** a table card is first rendered
- **THEN** “Chaves estrangeiras” is collapsed and its rows are hidden

#### Scenario: Expanding restores the rows

- **WHEN** the user expands “Chaves estrangeiras”
- **THEN** all relationships for the table are shown without changing the model

#### Scenario: Foreign keys start collapsed

- **WHEN** a table card is first rendered
- **THEN** “Chaves estrangeiras” is collapsed and its rows are hidden

### Requirement: Clear the selection from the canvas

Clicking empty canvas space MUST clear item selection. Pressing Escape MUST clear item selection, close item editing popovers, cancel relationship selection, and leave focus mode if active. The user MUST be able to change canvas tools, zoom, and drag cards after creating a table without reloading the diagram.

#### Scenario: Escape restores a neutral canvas

- **WHEN** the user presses Escape after selecting or creating a table
- **THEN** the selection returns to the database, transient editing modes close, and canvas tools remain usable

#### Scenario: Empty canvas click clears the table selection

- **WHEN** a table is selected and the user clicks an empty part of the canvas
- **THEN** the table card is no longer highlighted
- **AND** the selection returns to the project database
- **AND** the item panel closes

#### Scenario: Dragging starts from the card header

- **WHEN** a `MEMBER` presses and drags the header of a card
- **THEN** the card moves and the new position is persisted
- **AND** clicking the table name still selects the table

#### Scenario: Viewer cannot drag

- **WHEN** a `VIEWER` drags a card header
- **THEN** no position or layout write happens

## ADDED Requirements

### Requirement: Relationship edges are legible

Relationship edges MUST connect their actual table/column endpoints and use a bounded, readable route that does not extend far outside the endpoints when tables are nearby. Edge direction and cardinality markers MUST remain visible.

#### Scenario: Nearby tables have a compact edge

- **WHEN** a relationship connects two nearby table cards
- **THEN** its edge stays near the cards and visibly terminates at both endpoints

#### Scenario: Relationship endpoints follow a resized table

- **WHEN** a user resizes or moves a table that has relationships
- **THEN** each relationship endpoint remains attached to its matching column handle on the table boundary
- **AND** the edge is recalculated to connect both current handles
