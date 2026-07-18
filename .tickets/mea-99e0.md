---
id: mea-99e0
status: in_progress
deps: []
links: []
created: 2026-07-18T02:40:39Z
type: task
priority: 2
assignee: Shane Keulen
---
# e2e: deterministic date injection for Today/cook-flow journeys

Today container uses the real clock, so cook-meal/prep-chain/thaw journeys can't be e2e'd deterministically. Add MEALOPS_TODAY env override (server+web) or clock service; then add journeys: cook braise -> pantry decrements + leftovers appear; complete butcher task -> stock task unblocks.

