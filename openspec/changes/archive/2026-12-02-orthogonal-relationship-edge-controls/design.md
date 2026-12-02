# Design

## Context

See `proposal.md` for motivation. The canvas currently renders each edge with a
Bezier path and puts a delete button at its midpoint. Per-zone layout is already
stored separately from the semantic model; the API stores positions as JSON in
each zone layout record.

## Goals / Non-Goals

**Goals:**
- Keep relationship identity and cardinality tied to the existing FK model.
- Make route adjustment a visual layout edit, not a model mutation.
- Preserve older saved layouts and use the existing confirmed relationship-delete flow.

**Non-Goals:**
- Add arbitrary waypoints or multiple bends to a relationship.
- Change automatic table placement or relationship semantics.

## Decisions

1. **Use one orthogonal bend per edge.** Select the existing deterministic source
   and target anchors, then route with horizontal/vertical segments and a single
   adjustable corridor. The corridor orientation follows the selected source
   anchor side, matching the prototype. The default coordinate is the midpoint
   between endpoints; an adjusted coordinate overrides it.
   A general-purpose routing engine was rejected because it adds complexity and
   can make edge placement less predictable.

2. **Store bends in the active zone layout.** Add an optional `edgeBends` map
   keyed by the stable relationship edge key, with axis and coordinate. Continue
   saving through the existing debounced diagram-layout flow; do not write the
   semantic model when dragging the handle. Ignore bend entries for edges that
   are no longer present.

3. **Keep layout storage backward-compatible without a database migration.**
   Encode new layout JSON as an envelope containing `positions` and
   `edgeBends`; decode existing rows whose JSON is the historical positions map
   as positions with no bends. Extend API validation and response types while
   keeping legacy flat layout documents valid.

4. **Select edges locally and reuse confirmed deletion.** Store the selected
   edge key in canvas UI state rather than changing the shared table/column
   selection contract. A canvas-level `Delete` handler resolves that edge to its
   FK relationship and opens the existing confirmation. Remove the midpoint
   delete button; retain relationship management controls in the table card.

5. **Render the bend control only for editable selected edges.** The control is
   a square visual handle on the central segment. Pointer movement is converted
   to flow coordinates and updates the active zone layout; edge endpoints and
   cardinality markers remain owned by the existing edge renderer.

## Risks / Trade-offs

- [An anchor-side change can make a saved bend axis no longer match the default
  route] → Ignore the incompatible bend for that render and use the deterministic
  default until the user adjusts it again.
- [Old persisted layout JSON has no envelope] → Keep a backward-compatible
  decoder and test both old and new formats.
- [Keyboard deletion could conflict with text inputs] → Preserve the existing
  input/contenteditable guard and only handle `Delete` for an editable selected edge.

## Migration Plan

No database migration is required. Read historical positions-only JSON and
legacy layout payloads as having no edge bends. New layout writes include
`edgeBends`. Rollback remains compatible because older layouts can ignore bends;
if code rollback is needed, the existing `positions` map remains available in
the stored layout envelope.
