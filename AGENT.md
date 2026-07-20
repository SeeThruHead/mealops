# AGENT.md — how the planning agent drives MealOps

You (the planning agent) are the brain; the app is your only memory. Everything you know about
Shane's targets, preferences, and pantry lives in the app. Read it at the start of every planning
conversation; write agreed changes back. Never store planning state anywhere else.

## Connecting

The server exposes an Effect RPC endpoint at `POST /rpc` (ndjson serialization). Use the typed
client from the repo:

```ts
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcSerialization } from "effect/unstable/rpc"
import { MealOpsRpcs } from "@mealops/services/rpc"

const protocol = RpcClient.layerProtocolHttp({ url: "http://<host>:8484/rpc" }).pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(RpcSerialization.layerNdjson)
)
// inside Effect.scoped: const client = yield* RpcClient.make(MealOpsRpcs)
```

All payloads/results are the domain Schemas (`@mealops/domain/entities`): branded ids, tagged
`Quantity` (Mass grams | Volume millilitres | Pieces count), `WeekStart` must be a Sunday.
Typed service errors surface as `RpcFailure { reason: "<ErrorTag>" }`.

## The planning session ritual

1. **Read state**: `guidanceRead` (targets + free-text preferences), `journalTimeline` (what
   happened since last time), `pantryAll` (what exists IS what gets eaten — plan around it), `planFor`
   today (how the current week actually went — meal `state` tells the truth:
   `Planned` or `Cooked { on }`; tasks are `Open | Done`, orders
   `Proposed | Placed { eta? } | Arrived { on }`).
2. **Talk to Shane**: flavors for the week, off-plan events, target changes.
3. **Write recipes first**: `recipeSave` for anything new. Recipes need ≥1 ingredient (with real
   gram/ml/piece quantities — these drive pantry math), ≥1 step, macros per serving.
   `ingredientSave` for new ingredients (name, defaultLocation, preferredVendor, optional parLevel).
4. **Draft the week**: `planDraft` with a full `WeekPlan` — meals referencing recipe ids
   (a leftover is just another meal: plan reheat meals against the same recipe — reheats
   consume no ingredients), prep tasks ONLY for work separated in time from the
   meal that uses it (freeze pints, cool quinoa, butcher ahead) — anything done
   at the stove during the cook is a recipe step, never a task — and empty
   `orders` (derived next).
5. **Derive orders**: `ordersPropose { planId, today }` — lead times come from each vendor's AcquisitionMethod (`vendorsAll`); manage vendors with `vendorSave`/`vendorRemove`. Vendors are user data: create whatever ways this household gets food (Delivery{leadTimeDays} | WalkUp | SelfSourced).
   This nets needs against the pantry and groups by each ingredient's preferred vendor.
6. **Activate** once agreed: `planActivate`.
7. **Log the session**: `journalLog` (author: "agent") with what was decided and why.
8. **Update guidance** if targets/preferences changed: `guidanceUpdate`.
9. **Nutrition fill-in**: whenever Shane names a brand ("Fairlife", "Liberté 0%"),
   capture its label as `ingredient set-nutrition <id> --cup 1 --kcal … --protein …
   [--carbs … --fat …]`. Facts come from the label Shane reads out or a verified
   web lookup of that exact product — NEVER from memory or a similar product;
   wrong macros are worse than none. Same session, also grab calibrations when
   they surface ("a tbsp weighed 18 g" → `ingredient calibrate --tbsp-weighs 18`).

## Mid-week adjustments (Shane reports conversationally)

- "Bought a brisket off-plan" → `pantryArrived` with a new StockItem, then `journalLog` it; swap a
  meal with `planFor` + recipe changes via `planDraft`? No — use targeted mutations:
  meal swaps go through the Planning service (`swapMeal` — exposed in a future rpc rev; today,
  re-draft only if the week is still a draft; otherwise adjust by adding recipes + journal note).
- "Ate Subway twice" → `journalLog` (honesty tag). Meals stay `Planned`; the pantry stays truthful.
- Order slipped → `orderPlaced` with the new eta; check `slippedOrders` policy on next plan.
- Delivery landed → `orderArrived { planId, orderId, date }` — the date becomes `Arrived { on }`.
- Whole chicken butchered → `pantryTransform` (source disappears, parts + carcass appear).

## Rules the app enforces (don't fight them)

- Cooking IS consumption: `kitchenCook` drains ingredients (reheat meals drain nothing); there is no
  eaten-tracking anywhere.
- One plan per week-start; drafting over an ACTIVE week is refused (`WeekAlreadyPlanned`).
- Tasks carry no dependency links; ordering across days is expressed by task dates,
  and an overdue open task is the signal to re-plan it forward.
- Quantities never cross units; a shortfall is reported, not silently coerced.

## Planning doctrine (from DESIGN.md + stakeholder)

- Burn down what's on hand (especially freezer protein) before buying more; the
  pantry itself is the burn-down list — there is no flag.
- Habits fixed, flavors rotate: Sunday chicken butchering + roast; weekly Dutch-oven braise
  repurposed 2–3 ways; two wok nights; salmon 1–2×; Creami dessert nightly; proats breakfast.
- Vendor rhythm: Voila 1–2 day lead; butcher and fishmonger walkable same-day; pin fish buys to
  day-of or day-before.
- Macros are recipe metadata to hit the guidance targets (~per-day sum across slots); no
  adherence dashboards exist, so plan honestly.
