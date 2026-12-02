# Spec Delta

## MODIFIED Requirements

### Requirement: Relationship creation with automatic FK column
Creating a relationship by dragging between cards, via the `1:n` mode, or by
activating the connection tool and selecting the destination table followed by
the origin table MUST offer a pre-checked option to create the foreign-key
column named after the target table (`<target>_id`, editable). Confirming MUST
send the new column and the new relationship in a single model save; when the
column already exists it MUST be reused instead.

#### Scenario: Connecting two tables creates the FK column
- **WHEN** a `MEMBER` connects `cidade` to `estado` with the auto-create option on
- **THEN** a single save adds column `estado_id` to `cidade` and the relationship
- **AND** the card shows the column with the FK mark and the edge appears

#### Scenario: Click-connect selects destination then origin
- **WHEN** a `MEMBER` activates the connection tool, selects `estado` as the
  destination and then `cidade` as the origin
- **THEN** the existing relationship confirmation offers to create `estado_id`
- **AND** confirming creates the same `cidade` → `estado` relationship as the
  `1:n` flow

#### Scenario: Existing column is reused
- **WHEN** the target column already exists on the source table
- **THEN** no duplicate column is created and the relationship uses it

#### Scenario: Collision is reported
- **WHEN** the proposed FK column name already exists with an incompatible role
- **THEN** the dialog reports the conflict and no save is issued until resolved
