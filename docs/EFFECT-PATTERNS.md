# Effect v4 pattern audit — mealops vs effect-smol

Reference checkout: `docs/effect-smol` — gitignored, so it does NOT exist on a
fresh clone/CI/worktree. Provision it before relying on any instruction that
points here:

```bash
git clone --depth 1 https://github.com/Effect-TS/effect-smol docs/effect-smol
```
This repo is the canonical guide for all backend/frontend Effect work. Key locations:

| Topic | Where in effect-smol |
|---|---|
| v3→v4 migration | `migration/v3-to-v4.md` (27k), `migration/services.md`, `migration/schema.md` |
| Cookbook app | `cookbooks/src` |
| Atom (frontend state) | `packages/atom/react` → **`@effect/atom-react@4.0.0-beta.99`** on npm; core Atom lives at `effect/unstable/reactivity/Atom` + `AsyncResult` |
| OpenTelemetry | `packages/opentelemetry/src` → **`@effect/opentelemetry@4.0.0-beta.99`**: `OtelTracer`, `OtelLogger`, `OtelMetrics`, `NodeSdk`, `WebSdk`, `Resource` |
| AI/agent docs | `AGENTS.md`, `LLMS.md`, `ai-docs/` |

## Audit results (our code vs smol patterns)

**✅ Conformant**
- Services: `Context.Service<Self, Shape>()("id")` class syntax — exactly the v4 pattern
  (`migration/services.md`). All 8 services + 7 repos match.
- Layers: explicit `Layer.effect(Tag)(make)` (v4 does not auto-generate layers) — match.
- Schema: v4 `Schema.Struct`/`check(...)`/`brand` usage matches `migration/schema.md`.
- Errors: `Data.TaggedError` for domain errors, `Schema.ErrorClass` at the RPC boundary — match.
- RPC: `RpcGroup.make` + `toLayer` handlers + `RpcServer.toHttpEffect` + ndjson — matches the
  platform pattern; keep an eye on `cookbooks/` for middleware examples when auth middleware grows.

**❌ Deltas (tickets exist)**
1. **No `Effect.fn` anywhere in services** — smol treats `Effect.fn("Service.method")` as the
   standard for named, traced service methods (spans for free). → OTEL ticket `mea-6cvs` rewrites
   all service methods; until then our traces would be anonymous.
2. **Tracing**: we emit no telemetry. `@effect/opentelemetry@4.0.0-beta.99` provides `NodeSdk`
   (bun-compatible) for the server and `WebSdk` for the browser; `OtelTracer` bridges Effect spans
   to OTLP. → `mea-965i` (server), `mea-cojc` (browser propagation).
3. **Frontend state**: first-party `@effect/atom-react@4.0.0-beta.99` (peer: effect v4, react 19)
   supersedes the community lib assumed by the Atom epic. Core atoms are
   `effect/unstable/reactivity/Atom` with `AsyncResult` for loading/error — maps directly onto the
   planned query/mutation/Result tickets. Registry via `RegistryContext`; hooks:
   `useAtomValue/useAtomSet/useAtomRefresh` (see `packages/atom/react/src/Hooks.ts`). → Atom epic
   tickets updated to use these exact modules.
4. Minor: our `Layer.effectContext` persistence composition is legal but uncommon in smol — the
   cookbook style is per-repo `Layer.effect`; acceptable, revisit only if it fights us.

## Standing rule

Before writing new backend or atom code, grep effect-smol for the module you're touching
(`rtk grep -rn "<Module>" docs/effect-smol/packages/effect/src <topic>`); prefer its
idioms over memory or blog posts.
