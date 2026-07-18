---
id: mea-c391
status: open
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [cli, code-review]
---
# cli: reject --json + --file passed together

apps/cli/src/main.ts:88 — decodePayload silently prefers --json over --file when both are present; a stale --json from shell history silently wins over a freshly edited file. Fail loudly on the ambiguous combination.

