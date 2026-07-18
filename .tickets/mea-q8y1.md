---
id: mea-q8y1
status: in_progress
deps: []
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 1
assignee: Shane Keulen
---
# domain: leftovers as a StockHolding union arm (kill ghost ingredient ids)

DOMAIN-AUDIT.md #2. StockHolding = Schema.Union(TaggedStruct IngredientStock{...current StockItem fields minus cookedOn} | Leftover{id, recipeId, portions PortionCount, cookedOn, location fridge|freezer}). Kitchen banks Leftover{recipeId} — no more makeIngredientId('leftover-...') fabrication. Pantry/forecast/persistence/UI pattern-match on _tag instead of sniffing cookedOn. Leftover names resolve via recipe. takeLeftover decrements portions. Persistence: stock table gains doc-style holding or discriminator column; migrate existing rows.

## Acceptance Criteria

no leftover-prefixed ids anywhere; forecast ignores Leftover arm by type; kitchen/pantry/contract/e2e green

