# MealOps

Self-hosted, agent-driven meal planner and pantry brain. Open the Today screen and follow it —
what to thaw, prep, order, buy, and cook. All planning intelligence lives in a conversation with
the planning agent (Claude), which reads and writes this app over RPC. Not a calorie tracker, not
a fitness app. See `DESIGN.md` for the event storm and `AGENT.md` for the agent contract.

## Stack

- **pnpm** monorepo with **Moon** task caching; **Bun** is the runtime, never the installer
- **Effect 4** (beta) end to end: Schema + branded types in the domain, services as Effect
  services with typed errors, Effect SQL (`@effect/sql-sqlite-bun`) persistence, Effect RPC wire
- **React + Mantine** UI: pure components in `packages/ui` (Storybook + addon-vitest browser
  tests), thin containers in `apps/web`
- Auth: none in-app — Tailscale-only behind forward-auth (TinyAuth / Pocket ID); server trusts
  `Remote-User` / `X-Forwarded-User`

## Layout

| Path | What |
|---|---|
| `packages/domain` | Branded primitives, Schema entities (WeekPlan aggregate), pure rules |
| `packages/services` | Pantry, Kitchen, Planning, Procurement, Catalog, Journal, Household, Guidance + repo interfaces & in-memory impls + RPC group |
| `packages/persistence` | SQLite repos (Schema-validated docs) + migrations + contract tests |
| `packages/ui` | Pure Mantine components + Storybook |
| `apps/server` | Bun server: `/rpc` (ndjson), `/api/me`, SPA statics |
| `apps/web` | Containers wiring `packages/ui` to the typed RPC client |

## Develop

```bash
pnpm install
moon run ui:storybook          # component workbench
moon run server:dev            # bun --watch, sqlite at ./mealops.db
cd apps/web && pnpm dev        # vite w/ /rpc+/api proxy (run server too)
moon run :check                # full verification matrix (typecheck+unit+storybook+e2e), cached
```

Tests: 96 across domain/services/persistence/ui. Persistence tests run vitest under Bun
(`bunx --bun vitest`) because of `bun:sqlite`.

## Deploy

```bash
docker compose up -d --build   # sqlite persisted in the mealops-data volume, port 8484
```

Tailscale-only; put TinyAuth/Pocket ID forward-auth in front and pass the identity header.

## Tickets

Board lives in `.tickets/` (`tk ready`, `tk ls`). DESIGN.md governs scope.
