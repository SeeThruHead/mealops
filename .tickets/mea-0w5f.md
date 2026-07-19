---
id: mea-0w5f
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: feature
priority: 1
assignee: Shane Keulen
tags: [code-review, services]
---
# kitchen: reheat meals consume the leftover bank

cookMeal treats reheats like cooks: consumes raw ingredients, can mint leftovers. Add Recipe.reheatOf link; reheat cooks take portions from matching leftover bank (tolerant if absent) and never create leftovers. Tests.


## Notes

**2026-07-19T00:20:09Z**

Recipe.reheatOf links leftover-plate recipes to their cooked source; cookMeal on reheat draws meal.portions from matching banks oldest-first (tolerant when bank short/absent), never mints leftovers for reheats. Live week-2 reheat recipes patched with reheatOf via CLI. CookedMealReport.takenFromBank reports the draw.
