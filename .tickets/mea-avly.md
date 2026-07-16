---
id: mea-avly
status: open
deps: [mea-c41s]
links: []
created: 2026-07-16T05:36:47Z
type: task
priority: 2
assignee: Shane Keulen
---
# Test infra: Storybook Vitest addon (browser mode) for components; vitest + @effect/vitest for domain/services/repos

Every component story gets play/interaction tests via @storybook/addon-vitest. All domain logic, services, repositories tested with vitest (+@effect/vitest for Effect code). Moon tasks: test, test:ui, typecheck all cached.

