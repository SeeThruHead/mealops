---
id: mea-2u3x
status: closed
deps: []
links: []
created: 2026-07-19T04:16:21Z
type: chore
priority: 0
assignee: Shane Keulen
tags: [tooling, stakeholder]
---
# tooling: zero TypeScript escape hatches — ban casts, any, non-null assertions, ts-comments; fix all sites


## Notes

**2026-07-19T04:39:54Z**

Enforcement: consistent-type-assertions=never, no-explicit-any, no-non-null-assertion, ban-ts-comment all error in .oxlintrc.json (every project's check); tsconfig.base noUncheckedIndexedAccess=true. Notable fixes: branded casts dropped (assignable), withSpans deleted for per-method Effect.fn, MealChange derived from its Schema, sql rows Schema-decoded, opentelemetry pinned beta.98 killing telemetry double-casts, Mantine string->union via memberOf narrowing in ui/theme.ts, palette keys single-sourced, test runners use Effect.orDie. as const remains legal.
