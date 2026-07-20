---
name: invent-recipes
description: Invent healthy recipes for Shane — meal recipes or make-recipes (sauces, pickles) — macro-fitted with food blocks, built from his pantry, gear, and taste. Use when Shane asks for new recipes, healthy meal ideas, or something to do with an ingredient.
---

# Inventing recipes

MealOps is the substrate; this skill is the chef. A recipe you invent must be
cookable in Shane's actual kitchen tonight, not aspirational.

## Read before writing (every time — data beats memory)

1. `pnpm -C apps/cli --silent cli guidance show` — kcal/protein targets and
   the standing doctrines (Creami is the third meal, no shellfish, salmon is
   the only fish, white rice only, freezer rule, preservation doctrine).
2. `pantry list` — what exists IS the ingredient list. Prefer burn-down
   (aging produce, freezer protein) over anything that needs buying.
3. `ingredient list` — the flavor arsenal (Shaoxing, hoisin, mirin, gochujang,
   fish sauce, sesame oil, Maggi, Bovril, cumin, oregano, salsa verde,
   Razi sauce yields…) and any nutrition facts already recorded.
4. `recipe list` — never duplicate; extend the rotation instead.

## Macro fitting — docs/FOOD-BLOCKS.md

Compose per-serving macros from 100-kcal blocks (that file is the arithmetic).
House shape of a day: ~1800 kcal / 140 g protein across proats breakfast
(bag + milk + berries), two savory meals, one Creami pint (~335 kcal / 40 g).
So a savory meal should land **550–700 kcal and ≥45 g protein**. Get there
by anchoring 3–4 protein blocks (chicken, beef, salmon, egg whites, tofu),
1–2 carb blocks (jasmine rice, quinoa, potato), ≤1 deliberate fat block, and
vegetables in whatever volume fits — they are nearly free. Flavor comes from
the free-condiment list and the make-sauce shelf, not from calorie spend.

## Gear shapes recipes

Ninja Speedi (quinoa/rice + frozen veg below, protein crisping above, ~15
min), Demeyere 12" stainless (hard sears, fond, one-pot), Dutch oven
(braises), pressure cooker (stock), Ninja Creami (pints), rice cooker.
A recipe that ignores the gear is worse than one that uses it.

## Rules that are not optional

- Real quantities in canonical units (`--tbsp/--tsp/--cup` flags canonicalize);
  water is never a tracked ingredient but IS stated in steps with amounts.
- Steps a tired person can follow; technique cues live in steps ("don't stir
  for 60 seconds — let it crisp"), never as prep tasks.
- Meal recipes: `servings` + `macrosPerServing` (kcal + protein, computed from
  blocks, stated honestly). Make-recipes: `yields` instead — they produce
  pantry stock, no meal attached.
- Save via CLI field verbs or `recipe save --json`; NEVER python glue.
- New base ingredients get created with sensible location/category and
  `preferredVendor` loblaws unless obviously butcher/fishmonger.
- Anything uncertain about Shane's stock or taste: ask, don't invent. Seed
  data burned us once; his words outrank everything.

## Offer, don't force

Present invented recipes as a short menu (name, one-line hook, kcal/protein)
before saving more than one or two. Blunt feedback arrives fast — fold it in.
