# Tasks

## 1. Layout contract and persistence

- [x] 1.1 Extend API and web layout types/validation with optional per-zone `edgeBends`; keep legacy flat documents valid and verify round-trip plus malformed-value cases in API tests.
- [x] 1.2 Store bends with layout JSON while reading historical positions-only rows; ignore stale edge keys and verify legacy/new reads, writes and per-zone isolation in persistence tests.
- [x] 1.3 Carry `edgeBends` through zone loading, switching and debounced saves; verify edits save only layout and restore independently per zone in web tests.

## 2. Orthogonal edge geometry and controls

- [x] 2.1 Implement deterministic orthogonal route calculation from selected anchors with optional bend overrides; verify horizontal/vertical segments, endpoint attachment and default routes in geometry tests.
- [x] 2.2 Render orthogonal paths and a square bend handle on the selected editable edge; remove the midpoint `×` and verify edge styling, markers, viewer restrictions and pointer adjustment in edge tests.
- [x] 2.3 Add edge selection and route `Delete` to the existing relationship confirmation/model command; verify selection, cancel/confirm behavior, input guards and one model save in canvas tests.

## 3. End-to-end behavior

- [x] 3.1 Update the browser smoke flow to select an edge, adjust and reload its bend, and delete via `Delete`; verify the rendered route, layout persistence and relationship removal.

## 4. Validate

- [x] 4.1 Run web tests and typecheck; fix regressions introduced by this change.
- [x] 4.2 Run `bun run check` and `bun run test:e2e`; confirm the quality gate and full diagram flow pass.

## 5. Archive

- [x] 5.1 After review, sync delta specs, archive the change and verify the archived artifacts.
