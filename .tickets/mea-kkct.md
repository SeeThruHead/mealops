---
id: mea-kkct
status: in_progress
deps: []
links: []
created: 2026-07-18T06:00:20Z
type: task
priority: 1
assignee: Shane Keulen
---
# dashboard ops rail: fit the fixed pane, cap forecast tiers, fix zero-stock copy

Audit A (design/AUDIT-2026-07.md): left pane content overflows its fixed height — week bars clipped, vendors + guidance invisible. Budget the content: cap each forecast tier at 5 rows with '+N more' (count only), tighten section spacing, ensure everything fits at 1050px height. Forecast lines with zero stock must say what's needed ('need 300 g Wed') instead of '0 g -> 0 g' — extend DepletionLine/projection with neededDuringWeek or compute display in container.

## Acceptance Criteria

at 1800x1050 the whole rail renders (bars, vendors, guidance visible); no tier exceeds 5 rows; no '0 -> 0' copy; screenshots prove it

