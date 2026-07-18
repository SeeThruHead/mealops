---
id: mea-rg4i
status: in_progress
deps: []
links: []
created: 2026-07-18T06:00:20Z
type: task
priority: 1
assignee: Shane Keulen
---
# month calendar: scheme-aware planned-day fill

Audit C: planned-day cells use terracotta-0 (light tint) which renders as cream blobs in dark scheme (all palettes). Use a scheme-aware fill: light-dark(var(--mantine-color-terracotta-0), rgba/deep tint) or color-mix alpha of the accent. Applies to Dashboard MonthCalendar; check Round3 mock too.

## Acceptance Criteria

dark screenshots show subdued planned-day tint; light unchanged

