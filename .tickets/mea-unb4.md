---
id: mea-unb4
status: closed
deps: []
links: []
created: 2026-07-16T05:31:41Z
type: epic
priority: 2
assignee: Shane Keulen
---
# MealOps v1: agent-driven meal planning app

pnpm+moon monorepo, Effect 4, Bun runtime, SQLite, Mantine UI, agent-facing REST API. Self-hosted in homelab.


## Notes

**2026-07-16T06:05:04Z**

DESIGN.md governs. Order: ui components → domain → services → repos → persistence (Effect SQL/SQLite) → rpc → containers → e2e → deploy.
