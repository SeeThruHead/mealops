---
id: mea-1xg9
status: closed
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


## Notes

**2026-07-18T03:35:33Z**

Use FIRST-PARTY @effect/atom-react@4.0.0-beta.99 (peer effect v4 + react 19). Core: effect/unstable/reactivity/Atom + AsyncResult; RegistryContext + useAtomValue/useAtomSet/useAtomRefresh hooks. See docs/EFFECT-PATTERNS.md + ~/code/reference/effect-smol/packages/atom/react.
