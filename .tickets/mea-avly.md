---
id: mea-avly
status: closed
deps: [mea-c41s]
links: []
created: 2026-07-16T05:36:47Z
type: task
priority: 2
assignee: Shane Keulen
---
# Test infra: Storybook Vitest addon (browser mode) for components; vitest + @effect/vitest for domain/services/repos

Every component story gets play/interaction tests via @storybook/addon-vitest. All domain logic, services, repositories tested with vitest (+@effect/vitest for Effect code). Moon tasks: test, test:ui, typecheck all cached.


## Notes

**2026-07-16T06:05:04Z**

Storybook half DONE (addon-vitest browser tests green in packages/ui). Remaining: vitest + @effect/vitest wiring for domain/services/repos packages as they are created.

**2026-07-16T07:15:45Z**

Domain + services use plain vitest over Effect programs (runPromise) — sync/promise-based, no @effect/vitest needed yet; revisit if time-based testing appears.
