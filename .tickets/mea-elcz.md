---
id: mea-elcz
status: closed
deps: []
links: []
created: 2026-07-19T00:21:24Z
type: feature
priority: 0
assignee: Shane Keulen
tags: [domain, stakeholder]
---
# domain: leftovers are plan meals, not stock — remove the Leftover concept

Stakeholder: leftover handling is wrong; a leftover is just a reheat meal added to the plan via the agent. Rule: reheat meals consume nothing and mint nothing. Remove Leftover stock arm, takeLeftover, staleLeftovers, reheatOf, pantryTakeLeftover RPC, CLI take-leftover, leftover UI; procurement+forecast skip reheat meals; migration deletes Leftover rows; repoint week-2 reheat meals at original recipes and drop leftover-plate recipes.


## Notes

**2026-07-19T00:27:51Z**

Stakeholder pivot executed: Leftover stock arm deleted (StockHolding = IngredientStock); reheats consume/mint nothing; procurement+forecast skip reheat meals; pantryTakeLeftover RPC, CLI take-leftover, LeftoverCard UI, leftover rail, staleLeftovers, reheatOf all removed; ThawTaskCard extracted to its own file; migration 0013 deletes Leftover rows; live plan repointed at original recipes and leftover-plate recipes deleted. Full matrix green incl. 12 e2e.
