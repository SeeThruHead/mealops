---
id: mea-7ev7
status: in_progress
deps: []
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 2
assignee: Shane Keulen
---
# domain: branded journal timestamp + non-empty swapMeal change

DOMAIN-AUDIT.md #5. JournalNote.at: brand DateTimeMinute (isPattern YYYY-MM-DD HH:MM + real-date check). swapMeal change {} representable — require at least one of recipeId/cookKind (Schema union or check + typed error EmptySwap).

## Acceptance Criteria

invalid timestamps rejected at the edge; empty swap is a compile/decode error


## Notes

**2026-07-18T17:40:30Z**

Context: JournalNote.at currently free string 'YYYY-MM-DD HH:MM' (seed + web NoteComposer produce this shape). Brand as DateTimeMinute in primitives with isPattern + real-date check; decode at edges. swapMeal is in planning.ts (change {recipeId?, cookKind?}) — reject empty change with typed error; swapMeal has no RPC exposure yet, keep it service-level.
