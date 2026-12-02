# Design

## Context

The production canvas builds table cards and relationship edges from the current model. `CrowFootEdge` delegates orthogonal path construction to `connectionGeometry.ts`; relationship creation and persistence are coordinated by `DiagramCanvas` and the existing editing commands. See `proposal.md` and `specs/diagram-self-relationships/spec.md` for behavior.

## Goals / Non-Goals

**Goals:**
- Reuse the existing relationship command/save path so the FK column and relationship are atomic.
- Keep self-edge routing deterministic as table columns or relationships change.
- Preserve the existing edge selection, bend editing, and deletion mechanisms.

**Non-Goals:**
- Introduce a new edge library, persistence format, or layout service.
- Rework routing for relationships between different tables.

## Decisions

- Identify a self-edge from the relationship's source and referenced table identity, and pass that context to edge geometry. Do not infer it from coordinates, since coincident or overlapping cards are possible.
- Derive a stable route rank from the FK column's order in the table, rather than creation order. Assign compact, ordered lanes and stagger return endpoints in the corresponding nested order. Recompute the automatic route when the model or table geometry changes; retain an explicitly edited bend.
- Use a dedicated self-edge geometry branch in the pure geometry module. Keep handle axis and persisted bend coordinate consistent for each side so dragging the handle changes the rendered route.
- Render labels horizontally on horizontal segments and vertically on vertical segments, positioned away from arrowheads and table text.
- Reuse `createRelationshipCommand` and the current serialized save/undo path for atomic model changes. If current command semantics cannot represent source and target as the same table, extend that command and its tests rather than adding a second persistence route.

## Risks / Trade-offs

- [Many self-edges can require more canvas space] → Keep lane spacing compact and choose the clearer side based on neighboring cards.
- [Custom bends can conflict after card movement or resize] → Preserve explicit bends during ordinary rerenders; clear/recompute them only through the existing interaction rules.
- [Same-table relationships may expose assumptions in validation or relationship identity] → Add unit and integration coverage through the model command and API contract before UI wiring.

## Migration Plan

No schema migration is expected if the current relationship model permits source and target table names to match. Implement and test the command, geometry, and UI changes; deploy through the normal web build. Rollback is a web release rollback and does not require data migration.
