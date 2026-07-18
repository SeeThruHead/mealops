---
id: mea-8l1n
status: in_progress
deps: [mea-29zu, mea-8kda]
links: []
created: 2026-07-18T05:32:00Z
type: task
priority: 2
assignee: Shane Keulen
---
# ux/ui audit via Playwright -> ticket batch

After the dashboard lands: drive the real app at localhost:8484 with Playwright — screenshot every view (dashboard, cooking mode, pantry, recipes + detail, orders, calendar drill-ins, journal, settings) at desktop width in BOTH schemes and at least two palettes (hearth + one dark-leaning). Review each screenshot methodically: spacing rhythm, alignment, contrast (WCAG), typography hierarchy, empty/loading states, focus visibility, truncation, badge noise, aria/role coverage. Write findings to design/AUDIT-2026-07.md (committed, with screenshot paths) ranked by severity, then create one tk ticket per actionable finding-cluster.

## Acceptance Criteria

AUDIT doc committed with screenshots + severity-ranked findings; tickets filed for every cluster; no finding left undocumented

