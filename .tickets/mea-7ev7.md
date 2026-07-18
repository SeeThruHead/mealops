---
id: mea-7ev7
status: open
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

