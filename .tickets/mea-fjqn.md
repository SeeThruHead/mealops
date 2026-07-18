---
id: mea-fjqn
status: open
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [cli, code-review]
---
# cli: trim + drop empty segments when splitting --tag

apps/cli/src/main.ts:306 — bare t.split(',') persists ' prep' and '' tags into the journal (blank chips, tags that never group). Trim segments and filter empties before building JournalNote.tags.

