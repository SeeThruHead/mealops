---
id: mea-basu
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: chore
priority: 3
assignee: Shane Keulen
tags: [code-review, persistence]
---
# persistence: drop ghost stock_items columns

Leftover rows store recipeId in ingredient_id column (ghost id); ingredient_id+location never queried. Migration to drop both; fix header comment.

