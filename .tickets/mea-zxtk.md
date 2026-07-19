---
id: mea-zxtk
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: chore
priority: 3
assignee: Shane Keulen
tags: [code-review, persistence]
---
# persistence: atomic migration+ledger

migrate applies up then inserts ledger row non-atomically; crash re-runs migration. Wrap each in a transaction; note name-keyed ordering.

