---
id: mea-tas1
status: open
deps: []
links: []
created: 2026-07-22T05:09:35Z
type: epic
priority: 1
assignee: Shane Keulen
tags: [domain, architecture]
---
# Recipes become external behind a RecipeProvider port

MealOps' job is tasks/pantry/planning, not recipe management — Mealie/Tandoor do that better and our recipe surface is thin. Recipes move behind a swappable Effect RecipeProvider service with adapters (in-memory fake, JSON file, Tandoor, Mealie). Recipe pulled ONCE at plan time and its bill-of-materials snapshotted onto the plan item, so live plans never depend on an external app. Full design in design/RECIPES-EXTERNAL.md.

## Design

See design/RECIPES-EXTERNAL.md. Port: getRecipe(ref)->RecipeBoM, search(). BoM = {ingredientId,quantity}[] + servings + macrosPerServing + yields — the only recipe facts MealOps reads (consumeForCook, forecast, procurement, macro-fit, make-yields). Snapshot-at-plan-time, RecipeRef{source,externalId} for provenance. Hard part: external food catalog -> our IngredientId mapping (anti-corruption layer). Build order: port + in-memory + file adapter (no network), then Tandoor/Mealie.

