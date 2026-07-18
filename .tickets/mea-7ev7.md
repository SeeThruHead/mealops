---
id: mea-7ev7
status: closed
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

**2026-07-18T18:01:48Z**

DONE. DateTimeMinute brand in primitives.ts (pattern YYYY-MM-DD HH:MM + real-date check on the date part); JournalNote.at uses it; decode happens at the RPC edge via JournalNoteSchema payload. swapMeal change is now MealChange (exported from planning.ts): two-arm union requiring recipeId or cookKind — {} is a compile error, asserted with @ts-expect-error in planning.test.ts (no runtime EmptySwap error needed; swapMeal still has no RPC exposure, so the compile boundary is the only edge). No migration: the single live journal row + all seeds/tests already matched the shape (verified against mealops-dev.db). Call sites wrapped with makeDateTimeMinute: catalog.test, contract.test, seed-week1, OtherContainers (NoteComposer uses new Date().toISOString().slice(0,16) — UTC, fine for the pattern). Full moon :check green (domain 37, services 26, ui 65, persistence 16, e2e 12); dev server restarted on 8484 (bun run apps/server/src/main.ts with MEALOPS_DB=mealops-dev.db). UI Journal.tsx keeps a plain string at-prop — presentational, deliberate. If swapMeal ever gets RPC exposure, model MealChange as a Schema union there so decode enforces at-least-one.
