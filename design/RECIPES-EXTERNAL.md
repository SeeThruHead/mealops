# Recipes become external — MealOps plans over bills of materials

Stakeholder decision (2026-07-22): MealOps' job is **tasks, pantry stock, and
meal planning**. Recipe *management* is not its job — Mealie and Tandoor do it
far better. Our own recipe surface is thin and unloved. So recipes move outside,
behind a swappable provider.

## What MealOps actually needs from a recipe

Not the recipe — a **bill of materials**. Every core operation reads only:

- `ingredients: {ingredientId, quantity}[]` — `consumeForCook` decrements pantry,
  forecast + procurement project needs
- `servings` — scale factor
- `macrosPerServing` — macro fitting to guidance
- `yields` — make-recipes produce pantry stock

Steps, images, tags, scaling UI, URL import — never read by MealOps. That is
exactly the surface Mealie/Tandoor own.

## The provider port

An Effect service, swappable per Effect's layer mechanism:

```
RecipeProvider {
  getRecipe(ref: RecipeRef): Effect<RecipeBoM, RecipeNotFound>
  search(query): Effect<ReadonlyArray<RecipeSummary>>
}
```

Adapters (any can be layered in; can run several behind a routing layer):
- `recipeProviderInMemory` — fake, for tests. No network.
- `recipeProviderFile` — reads a JSON file of RecipeBoMs. Shane's own recipes.
- `recipeProviderTandoor` — maps Tandoor `/api/recipe/{id}` → RecipeBoM.
- `recipeProviderMealie` — maps Mealie recipe → RecipeBoM.

## Snapshot at plan time — do NOT resolve live

Stakeholder: "you could pull the recipe when creating the tasks." When a meal
enters the plan, the provider is called ONCE and the BoM is **copied onto the
plan item**. Consequences:

- the plan stands alone — cooking, forecast and orders never call the provider
  again, so an external app being down/changed/gone cannot break a live plan
- matches the house rule: a planned meal always carries a concrete BoM, never a
  dangling pointer to something mutable
- a `RecipeRef {source, externalId}` rides along as provenance, so the meal can
  be re-pulled deliberately (a "refresh from source" action), never implicitly

## The one hard part: food → ingredient mapping

External recipes reference THEIR food catalog (Tandoor `Food`, Mealie
`IngredientFood`), keyed by their ids. Pantry stock decrements against OUR
`IngredientId`. So importing a recipe requires resolving each external food to a
MealOps ingredient (or creating one). That mapping is the anti-corruption layer
and the genuinely new work — everything at the HTTP boundary is untyped, and our
branded types + Option guarantees must be re-established on the way in.

The in-memory and file adapters sidestep this by speaking MealOps ids directly;
the Tandoor/Mealie adapters carry a `foodId -> IngredientId` map (persisted,
editable, with a "create missing ingredient" path).

## Migration shape

- `Recipe` shrinks toward `RecipeBoM` (ingredients + servings + macros + yields);
  authoring/presentation fields leave.
- `RecipeRepo` becomes one adapter (`recipeProviderInternal`) behind the port,
  so nothing breaks on day one.
- Build order: port + in-memory fake + file adapter first (no external dep),
  prove the plan-time snapshot, then add a real Tandoor/Mealie adapter.

## Open

- Where do invented recipes (the invent-recipes skill) get written — into the
  chosen external app, or into the file provider? Probably the file provider,
  which then syncs out.
- Do we keep an internal ingredient catalog forever (yes — pantry vocabulary is
  ours), while recipes float externally. See [[mealops-task-doctrine]].
