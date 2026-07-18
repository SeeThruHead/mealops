---
id: mea-t5ht
status: in_progress
deps: []
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 1
assignee: Shane Keulen
---
# pantry view redesign: two-column, dense, everything visible

Stakeholder: 'pantry view is idiotic'. Screenshot audit confirms: 21 forecast rows each spanning the full 1800px (name far-left, value far-right — 1400px of dead space per row), the actual pantry below the fold, controls stranded mid-page, tab count badge clipped ('1..'), sparse table with the category badge orphaned at the right edge, leftovers buried at the bottom. Redesign: constrained two-column layout — MAIN (left, ~2/3): controls row on top (search + location segmented control + sort + eat-me-down + category chips in ONE compact cluster), then a DENSE table grouped by category (name, qty, par bar inline next to qty, eat-me-down flag, tight columns — no full-width stretching); RAIL (right, ~1/3): compact depletion forecast (the dashboard's capped treatment with 'need X' lines) + leftovers cards. Fix the clipped tab badge. All theme tokens. Stories + play tests for grouping/controls cluster; screenshot verification.

## Acceptance Criteria

no full-width name/value rows; pantry table visible without scrolling at 1050px; badge not clipped; screenshots prove it

