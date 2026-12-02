# Design

The toolbar action currently assigns new tables to `Principal`; change it to use the active zone and position it at the visible canvas center. Keep import behavior unchanged.

Combine the existing cross-zone and internal relationship lists into one foreign-key section in `TableNode`, retaining each relationship's direction and endpoint data. Initialize the section collapsed.

Make Escape a canvas-level cancellation action for transient state (selection, popovers, relationship mode, focus); retain clicking empty canvas as a selection clear. Verify React Flow's pan/selection settings through browser interactions rather than relying only on component tests.

Inspect edge paths under real node dimensions and collapsed cards. Use a path strategy that remains bounded between the connection endpoints, preserving edge markers and delete affordance.

Testing includes unit/component tests and a Playwright workflow that signs in, opens a project, switches to a non-default zone, creates/edits/moves/deselects a table, zooms and changes tools, creates a relationship, and checks the rendered edge endpoint geometry.
