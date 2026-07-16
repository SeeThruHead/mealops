---
id: mea-gh1s
status: closed
deps: [mea-zqjx]
links: []
created: 2026-07-16T05:37:05Z
type: task
priority: 2
assignee: Shane Keulen
---
# Playwright e2e suite (RTL selector philosophy: role/label/text first, testid escape hatch, no css/xpath)

Full user journeys: login, view today, tick meals, manage orders, set targets, weigh-in. Runs against built app + seeded sqlite. Accessible-first queries per RTL guidance regardless of runner (Playwright / vitest browser).

