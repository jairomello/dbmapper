# Proposal

## Why

The diagram becomes difficult to use after creating tables: creation jumps to `Principal`, selection can obstruct further work, and relationship edges can route far outside the visible model. Relationship sections also open expanded and use an unclear label.

## What Changes

- Create tables in the active zone and at a useful visible position.
- Make selection, Escape, canvas deselection, tool switching, zooming, and table dragging recoverable and reliable after mutations.
- Improve relationship edge routing and cover creating a relationship through the UI.
- Start relationship keys collapsed and present them under the single label “Chaves estrangeiras”.

Non-goals: redesigning the diagram or changing its persistence/API contract.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `diagram-canvas`: reliable selection and navigation, collapsed key section, improved edge rendering.
- `diagram-editing`: create a table in the active zone and continue editing/navigation after creation.
- `diagram-zones`: newly created tables belong to the active zone; display foreign keys without the cross-model label.

## Impact

`apps/web/src/components/DiagramCanvas.tsx`, `TableNode.tsx`, diagram edge/layout code, and their component/Playwright tests. No API or database changes.
