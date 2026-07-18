---
id: mea-k02y
status: in_progress
deps: []
links: []
created: 2026-07-18T06:00:20Z
type: task
priority: 2
assignee: Shane Keulen
---
# dashboard chrome & copy: kicker clamp, humanized dates, unplanned-day CTA

Audit D: (1) week-theme kicker pushes 'Cooking mode' button into truncation — clamp/ellipsize the kicker, never the button; (2) raw ISO dates leak into copy (Orders heading 'week of 2026-07-19') — humanize; (3) an unplanned selected day is a blank void — offer 'Week starts Sun 19 →' jump to the next planned day.

## Acceptance Criteria

long theme never truncates the button; no ISO dates in visible copy; unplanned day shows next-planned CTA that navigates

