# Tasks

## 1. Relationship command and creation flow

- [x] 1.1 Extend relationship validation/commands for source and target being the same table; verify with command tests for valid, duplicate-FK, and invalid-column cases.
- [x] 1.2 Add the self-relationship confirmation flow to the diagram connection tool; verify cancel, duplicate-name feedback, and one serialized save on confirmation.

## 2. Self-edge geometry and interaction

- [x] 2.1 Implement deterministic self-edge route ranking by FK column order and staggered return endpoints; verify nested, non-crossing paths with geometry unit tests for two and three FKs.
- [x] 2.2 Support bend-handle editing for each self-edge orientation and readable labels on horizontal/vertical tracks; verify dragging updates the rendered path and tests cover both orientations.
- [x] 2.3 Verify self-edges remain selectable and deletable through the existing confirmation and undo flows with component tests.

## 3. Integration validation

- [x] 3.1 Run `bun run check` and resolve failures; verify existing relationship, layout, and canvas suites still pass.
- [x] 3.2 Run the diagram e2e flow with a self-referencing table; verify creation, reload persistence, route visibility, selection, bend adjustment, and deletion.

## 4. Validate

- [x] 4.1 Review the implementation against every scenario in `specs/diagram-self-relationships/spec.md`; verify all scenarios have automated coverage or documented manual evidence.

## 5. Archive

- [x] 5.1 Archive the completed change with OpenSpec and verify the resulting spec is present under `openspec/specs/diagram-self-relationships/`.
