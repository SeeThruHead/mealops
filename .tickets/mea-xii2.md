---
id: mea-xii2
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [code-review, persistence]
---
# persistence: journal contract divergence (dup ids, tie order)

sqlite append dies on duplicate note id, in-memory appends dupes; newestFirst tie-break inconsistent for equal at. Make both id-idempotent and tiebreak by id; extend contract test.

