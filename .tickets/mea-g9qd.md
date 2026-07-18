---
id: mea-g9qd
status: in_progress
deps: []
links: []
created: 2026-07-18T02:40:39Z
type: task
priority: 2
assignee: Shane Keulen
---
# services: RPC handler unit tests via RpcTest

rpc.ts is the only untested service module — covered today only by a live smoke + e2e. Use effect/unstable/rpc RpcTest to exercise MealOpsRpcs handlers in-memory: payload schema validation, RpcFailure mapping from each typed domain error, guidance round-trip.

