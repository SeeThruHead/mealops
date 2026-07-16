---
id: mea-5cil
status: closed
deps: [mea-l4iv, mea-zqjx]
links: []
created: 2026-07-16T05:31:41Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-unb4
---
# Dockerfile + compose stack for homelab deploy


## Notes

**2026-07-16T06:05:04Z**

Dockerfile from v0 spike is stale (build failing, wrong layout). Redo for final architecture; deploy via homelab digest-pin pattern.

**2026-07-16T07:45:18Z**

Rebuilt for final layout: node+pnpm hoisted install & vite build stage, bun runtime stage.
