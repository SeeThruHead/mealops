---
id: mea-vvst
status: open
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [cli, code-review]
---
# cli: schema-validate args/flags instead of throwing make* constructors

apps/cli/src/main.ts:185 etc — makeDateISO/makePlanId/makeKcal throw inside Effect.gen, so a bad date like 2026-02-30 dies as a fiber defect with a raw stack trace. Wrap in Effect.try (like decodePayload's 'payload rejected: ...') or use Flag/Argument.withSchema so parse errors render as clean usage errors.

