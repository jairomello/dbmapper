## MODIFIED Requirements

### Requirement: Table assignment to zones

Newly created or imported tables MUST land in `Principal`. A table created directly from the diagram toolbar MUST instead be added to the currently active zone, which MUST remain active.

#### Scenario: Canvas-created table uses active zone

- **WHEN** a table is created from the toolbar while `Offboarding` is active
- **THEN** the table belongs to `Offboarding` and `Offboarding` remains active

#### Scenario: Moving a table between zones

- **WHEN** a `MEMBER` adds `cidade` to zone `Geografia` while it is also in `Principal`
- **THEN** `cidade` appears on both the `Principal` and the `Geografia` tabs
- **AND** each tab keeps its own position and size for the card

#### Scenario: New tables land in the default zone

- **WHEN** a table is created or a model is imported outside the canvas toolbar flow
- **THEN** it belongs to `Principal`

#### Scenario: A table can stay outside every zone

- **WHEN** a table is removed from all of its zones
- **THEN** it still exists in the model and in the semantic tree
- **AND** it is rendered on no zone tab

### Requirement: Cross-zone keys are derived

Relationships MUST be derived from model and zone membership, including relationships whose other endpoint is outside the active zone. The diagram MUST present them together under the card's “Chaves estrangeiras” section; it MUST NOT label them “Chaves entre modelos”.

#### Scenario: Cross-zone relationship is identified as a foreign key

- **WHEN** a relationship connects a table in the active zone to a table outside it
- **THEN** the relationship appears under “Chaves estrangeiras”

#### Scenario: Cross-zone relationship shows in the right strip

- **WHEN** a relationship connects a table in `Principal` to a table that is not in `Principal`
- **THEN** it appears under “Chaves estrangeiras” on both cards

#### Scenario: Internal relationship stays internal

- **WHEN** both tables of a relationship belong to the active zone
- **THEN** it appears under “Chaves estrangeiras”
