# diagram-self-relationships Specification

## Purpose

Define how members create and work with self-referencing relationships on the
DBMapper diagram while keeping their foreign-key columns and visual routes clear.

## Requirements

### Requirement: Create a self-relationship with a foreign-key column
The diagram MUST let a MEMBER create a relationship from a table back to itself and confirm the name of the foreign-key column before saving. The column and relationship MUST be persisted together.

#### Scenario: Confirm a self-relationship
- **WHEN** a MEMBER activates relationship mode and selects the same table as source and destination
- **THEN** a confirmation dialog identifies the table and requests an FK column name
- **AND** confirming creates the column and self-relationship in one model save

#### Scenario: Reject a duplicate FK column
- **WHEN** the entered FK column name already exists on that table
- **THEN** the dialog reports the duplicate and does not save a column or relationship

#### Scenario: Cancel self-relationship creation
- **WHEN** the MEMBER cancels the confirmation dialog
- **THEN** the model remains unchanged and relationship mode ends

### Requirement: Route self-relationship edges without avoidable crossings
The diagram MUST route multiple self-relationship edges on compact, ordered orthogonal tracks around their table, placing tracks on a side with available space when practical. Return endpoints MUST be staggered in a consistent order near the referenced column to keep arrowheads distinguishable.

#### Scenario: Multiple foreign keys reference the primary key
- **WHEN** a table has multiple self-relationships targeting its primary key
- **THEN** their tracks are ordered and compact
- **AND** their return endpoints are visibly staggered without avoidable edge crossings

#### Scenario: A preferred side is obstructed
- **WHEN** another table obstructs the preferred routing side
- **THEN** the diagram chooses a less obstructed side when one is available

### Requirement: Select and adjust self-relationship edges
Self-relationship edges MUST support the same selection and bend-handle interaction as other edges. Dragging the handle MUST move the route's bend and persist it through the existing layout mechanism.

#### Scenario: Select and adjust a self-relationship
- **WHEN** an editor selects a self-relationship edge and drags its bend handle
- **THEN** the edge remains selected and its route changes with the handle

#### Scenario: Delete a selected self-relationship
- **WHEN** an editor selects a self-relationship and requests deletion with the supported keyboard shortcut
- **THEN** the existing confirmation flow is shown and confirming removes the relationship through the model-editing flow

### Requirement: Keep self-relationship labels readable
Self-relationship labels MUST remain readable in both horizontal and vertical route orientations without obscuring table columns or arrowheads.

#### Scenario: Label on a horizontal track
- **WHEN** a self-relationship route uses a horizontal track
- **THEN** its label is rendered horizontally

#### Scenario: Label on a vertical track
- **WHEN** a self-relationship route uses a vertical track
- **THEN** its label is oriented to remain legible along that track
