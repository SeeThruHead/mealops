---
id: mea-z2a2
status: closed
deps: [mea-c0e8]
links: []
created: 2026-07-18T03:05:52Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-3x2b
---
# atom: mutation atoms w/ invalidation (cook, completeTask, orderPlaced/Arrived, takeLeftover, journalLog, guidanceUpdate, householdSave)

Atom.fn mutations that refresh the affected query atoms on success (cook invalidates plan+pantry; order actions invalidate plan; etc). Callback props on pure components call mutation atoms.

