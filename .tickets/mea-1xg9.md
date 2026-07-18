---
id: mea-1xg9
status: open
deps: []
links: []
created: 2026-07-18T03:05:52Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-3x2b
---
# atom: runtime + RPC client atoms (replace ManagedRuntime rpc.ts)

Atom runtime layer providing the ndjson RpcClient protocol; expose the typed MealOps client via atoms (AtomRpc if the lib ships it for effect v4, else Atom.runtime + Atom.make over RpcClient.make). rpc.ts promise wrapper deleted.

