---
id: mea-3l1u
status: open
deps: []
links: []
created: 2026-07-19T19:38:27Z
type: task
priority: 2
assignee: Shane Keulen
---
# Unify meals and prep into one day-timeline task model

Stakeholder direction (Jul 19): cooking a recipe is just a kind of task. Remodel the plan day as one timeline of tasks — Cook { recipeId, slot, portions } | Prep { title, details } — instead of parallel meals[]/tasks[] arrays. Touches kitchen (cook = completing a Cook task), pantry math, orders derivation, forecast, macros/day sums, calendar + strip VMs, CLI, seeds. Design pass first (DESIGN.md event storm update), then migrate aggregate JSON docs. UI already renders a merged timeline (dayTimeline in Dashboard.tsx) as the interim step; task placement within the day is currently heuristic (prep before dessert) — the union should give tasks a real slot/anchor.

