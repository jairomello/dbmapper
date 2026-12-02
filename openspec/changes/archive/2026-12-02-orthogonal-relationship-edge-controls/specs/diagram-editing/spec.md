# Spec Delta

## ADDED Requirements

### Requirement: Delete the selected relationship from the canvas
A `MEMBER` MUST be able to delete a selected relationship edge with `Delete`.
Deletion MUST use the existing confirmation and audited model-editing flow.

#### Scenario: Delete asks for confirmation
- **WHEN** a `MEMBER` selects a relationship edge and presses `Delete`
- **THEN** the relationship deletion confirmation is shown
- **AND** canceling leaves the model unchanged

#### Scenario: Confirming removes the relationship
- **WHEN** a `MEMBER` confirms deletion of the selected relationship
- **THEN** the relationship and its edge are removed after the model save
