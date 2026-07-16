---
id: mea-wbwt
status: closed
deps: [mea-v5vf]
links: []
created: 2026-07-16T05:36:47Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-wbwt
---
# ProfileService: profile + targets (source of truth the agent reads)


## Notes

**2026-07-16T05:49:20Z**

Auth simplified: forward-auth (Pocket ID/TinyAuth) header middleware + users table.

**2026-07-16T05:49:56Z**

Reopened + reframed: PlanningGuidanceService — calorie/protein targets, food likes/dislikes, flavor guidance, free-text agent notes. Source of truth for agent planning inputs (agent stores NO state outside the app). Not surfaced as tracking UI.
