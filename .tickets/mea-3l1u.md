---
id: mea-3l1u
status: in_progress
deps: []
links: []
created: 2026-07-19T19:38:27Z
type: task
priority: 2
assignee: Shane Keulen
---
# Unify meals and prep into one day-timeline task model

Stakeholder direction (Jul 19): cooking a recipe is just a kind of task. Remodel the plan day as one timeline of tasks — Cook { recipeId, slot, portions } | Prep { title, details } — instead of parallel meals[]/tasks[] arrays. Touches kitchen (cook = completing a Cook task), pantry math, orders derivation, forecast, macros/day sums, calendar + strip VMs, CLI, seeds. Design pass first (DESIGN.md event storm update), then migrate aggregate JSON docs. UI already renders a merged timeline (dayTimeline in Dashboard.tsx) as the interim step; task placement within the day is currently heuristic (prep before dessert) — the union should give tasks a real slot/anchor.


## Notes

**2026-07-20T01:43:02Z**

Design pass DONE (commit 2e3a6a0) — DESIGN.md 'Day-timeline unification': union shape, operation collapse, decode-time migration, 5-stage implementation plan. BLOCKED on one stakeholder call before any code: what anchors a Prep item within the day — (a) optional anchor MealSlot, (b) rank index, (c) date-only/status-quo? Guessing wrong means re-migrating stored plans. Ask Shane, then implement stages in order, each landing green.

**2026-07-20T01:44:11Z**

Unblocking decision: Prep items are date-only (status-quo ordering — cooks by slot, preps after). This forecloses nothing: anchor/rank can be added later as optionalKey with zero migration. Proceeding with implementation.
