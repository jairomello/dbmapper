## MODIFIED Requirements

### Requirement: Create and delete tables from the canvas

The canvas MUST let a `MEMBER` create a table from the context menu at the cursor or from the toolbar in the visible canvas area. A table created in the toolbar MUST be added to the currently active zone without switching zones. Creation MUST NOT leave the canvas in a state that blocks deselection, tool changes, zoom, table movement, or editing the new table.

#### Scenario: Toolbar creates in the active zone

- **WHEN** a `MEMBER` creates a table from the toolbar while a non-Principal zone is active
- **THEN** the new table appears in that zone at a visible position
- **AND** the active zone remains unchanged

#### Scenario: Context menu creates a table at the cursor

- **WHEN** a `MEMBER` right-clicks empty canvas space and chooses "Adicionar tabela"
- **THEN** a new table is created in the model at that position
- **AND** the tree shows the new table

#### Scenario: Deleting a table requires confirmation

- **WHEN** a `MEMBER` chooses to delete a table from the context menu and confirms
- **THEN** the table and its columns and relationships are removed from the model
- **AND** undo restores the table with its columns and relationships

#### Scenario: Continue working after table creation

- **WHEN** a `MEMBER` creates a table and selects it
- **THEN** the user can clear the selection, change canvas tools, zoom, move the card, and edit the table
