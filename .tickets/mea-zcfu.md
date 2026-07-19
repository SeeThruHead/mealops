---
id: mea-zcfu
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [code-review, rpc]
---
# rpc: server-generated journal ids/timestamps

journalLog takes client-fabricated NoteId + DateTimeMinute (caused web UTC bug). Accept {author,text,tags}, server mints id + local-time at. Update web + CLI callers.

