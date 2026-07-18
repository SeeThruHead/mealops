/**
 * Week-1 seed, performed through the RPC API exactly as the planning agent
 * would: guidance → household → ingredients → pantry bootstrap (freezer
 * burn-down stock) → recipes → week draft w/ prep chains → derive orders →
 * activate → journal the session.
 *
 * Run with the server up:  MEALOPS_URL=http://localhost:8484 bun run scripts/seed-week1.ts
 */
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcSerialization } from "effect/unstable/rpc"
import { MealOpsRpcs } from "@mealops/services/rpc"
import type { Quantity, Recipe, StockHolding } from "@mealops/domain/entities"
import {
  makeCount,
  makeDateISO,
  makeDateTimeMinute,
  makeGrams,
  makeHouseholdId,
  makeIngredientId,
  makeKcal,
  makeLeadTimeDays,
  makeMealId,
  makeMillilitres,
  makeNoteId,
  makePlanId,
  makePortionCount,
  makeProteinGrams,
  makeRecipeId,
  makeStockItemId,
  makeVendorId,
  makeTaskId,
  makeUserId,
  makeEmail,
  makeWeekStart
} from "@mealops/domain/primitives"

const URL = process.env.MEALOPS_URL ?? "http://localhost:8484"

const g = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })
const ml = (n: number): Quantity => ({ _tag: "Volume", millilitres: makeMillilitres(n) })
const pcs = (n: number): Quantity => ({ _tag: "Pieces", count: makeCount(n) })

const ing = (
  id: string,
  name: string,
  defaultLocation: "fridge" | "freezer" | "pantry",
  category: "produce" | "protein" | "dairy" | "grain" | "sauce" | "spice" | "frozen" | "staple" | "other",
  preferredVendor: string,
  parLevel?: Quantity
) => ({ id: makeIngredientId(id), name, defaultLocation, category, preferredVendor: makeVendorId(preferredVendor), ...(parLevel ? { parLevel } : {}) })

const INGREDIENTS = [
  // proteins
  ing("i-whole-chicken", "Whole chicken", "fridge", "protein", "butcher"),
  ing("i-chicken-breast", "Chicken breasts", "freezer", "protein", "butcher"),
  ing("i-chicken-thigh", "Chicken thighs", "fridge", "protein", "butcher"),
  ing("i-chicken-carcass", "Chicken carcass", "fridge", "protein", "butcher"),
  ing("i-chuck-roast", "Chuck roast", "fridge", "protein", "butcher"),
  ing("i-ground-beef", "Ground beef (patties)", "freezer", "protein", "butcher"),
  ing("i-salmon", "Salmon fillets", "fridge", "protein", "fishmonger"),
  // pantry staples
  ing("i-jasmine-rice", "Jasmine rice", "pantry", "grain", "voila", g(3000)),
  ing("i-oats", "Rolled oats", "pantry", "grain", "voila", g(1500)),
  ing("i-protein-powder", "Whey protein (vanilla/choc)", "pantry", "staple", "voila", g(900)),
  ing("i-soy", "Soy sauce", "pantry", "sauce", "voila", ml(500)),
  ing("i-dark-soy", "Dark soy", "pantry", "sauce", "voila", ml(250)),
  ing("i-oyster", "Oyster sauce", "pantry", "sauce", "voila", ml(300)),
  ing("i-fish-sauce", "Fish sauce", "pantry", "sauce", "voila", ml(300)),
  ing("i-gochujang", "Gochujang", "fridge", "sauce", "voila", g(250)),
  ing("i-sf-pudding", "Sugar-free pudding mix", "pantry", "staple", "voila", pcs(4)),
  ing("i-rigatoni", "Rigatoni", "pantry", "grain", "voila", g(1000)),
  ing("i-tortillas", "Tortillas", "pantry", "grain", "voila", pcs(10)),
  // fresh
  ing("i-broccoli", "Broccoli", "fridge", "produce", "voila"),
  ing("i-basil", "Thai basil", "fridge", "produce", "voila"),
  ing("i-chili", "Bird's eye chilies", "fridge", "produce", "voila"),
  ing("i-garlic", "Garlic", "pantry", "produce", "voila", pcs(2)),
  ing("i-onion", "Onions", "pantry", "produce", "voila", pcs(4)),
  ing("i-tomato-sauce", "Tomato passata", "pantry", "sauce", "voila", ml(700)),
  ing("i-mixed-veg", "Frozen mixed vegetables", "freezer", "frozen", "voila", pcs(2)),
  ing("i-milk", "Milk 1%", "fridge", "dairy", "voila", ml(2000)),
  ing("i-greek-yogurt", "Greek yogurt 0%", "fridge", "dairy", "voila", g(750)),
  ing("i-eggs", "Eggs", "fridge", "protein", "voila", pcs(12)),
  ing("i-berries", "Frozen berries", "freezer", "frozen", "voila", g(600))
] as const

/** What's physically in the kitchen right now — the freezer burn-down state. */
const BOOTSTRAP_STOCK: ReadonlyArray<StockHolding> = [
  { _tag: "IngredientStock", id: makeStockItemId("s-breasts"), ingredientId: makeIngredientId("i-chicken-breast"), location: "freezer", quantity: g(1800), eatMeDown: true, note: "6 breasts — eat these down" },
  { _tag: "IngredientStock", id: makeStockItemId("s-patties"), ingredientId: makeIngredientId("i-ground-beef"), location: "freezer", quantity: g(1360), eatMeDown: true, note: "8 patties — break up as ground beef" },
  { _tag: "IngredientStock", id: makeStockItemId("s-mixveg"), ingredientId: makeIngredientId("i-mixed-veg"), location: "freezer", quantity: pcs(2), eatMeDown: true },
  { _tag: "IngredientStock", id: makeStockItemId("s-rice"), ingredientId: makeIngredientId("i-jasmine-rice"), location: "pantry", quantity: g(2500), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-soy"), ingredientId: makeIngredientId("i-soy"), location: "pantry", quantity: ml(350), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-darksoy"), ingredientId: makeIngredientId("i-dark-soy"), location: "pantry", quantity: ml(200), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-oyster"), ingredientId: makeIngredientId("i-oyster"), location: "pantry", quantity: ml(250), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-fishsauce"), ingredientId: makeIngredientId("i-fish-sauce"), location: "pantry", quantity: ml(250), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-gochujang"), ingredientId: makeIngredientId("i-gochujang"), location: "fridge", quantity: g(200), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-oats"), ingredientId: makeIngredientId("i-oats"), location: "pantry", quantity: g(400), eatMeDown: false },
  { _tag: "IngredientStock", id: makeStockItemId("s-protein"), ingredientId: makeIngredientId("i-protein-powder"), location: "pantry", quantity: g(500), eatMeDown: false }
]

const recipe = (
  id: string,
  name: string,
  summary: string,
  servings: number,
  minutes: number,
  kcal: number,
  protein: number,
  ingredients: ReadonlyArray<{ id: string; q: Quantity; note?: string }>,
  steps: ReadonlyArray<string>,
  tags: ReadonlyArray<string>
): Recipe => ({
  id: makeRecipeId(id),
  name,
  summary,
  servings: makePortionCount(servings),
  totalMinutes: minutes,
  macrosPerServing: { kcal: makeKcal(kcal), protein: makeProteinGrams(protein) },
  ingredients: ingredients.map((i) => ({
    ingredientId: makeIngredientId(i.id),
    quantity: i.q,
    ...(i.note ? { note: i.note } : {})
  })),
  steps,
  tags: [...tags]
})

const RECIPES: ReadonlyArray<Recipe> = [
  recipe("r-proats", "Proats", "Overnight protein oats — the daily anchor.", 1, 5, 400, 40,
    [
      { id: "i-oats", q: g(60) },
      { id: "i-protein-powder", q: g(35) },
      { id: "i-milk", q: ml(250) },
      { id: "i-berries", q: g(80) }
    ],
    ["Mix oats, protein, milk in a jar.", "Fridge overnight. Berries on top in the morning."],
    ["breakfast", "no-cook"]),
  recipe("r-roast-chicken", "Sunday roast chicken", "The Sunday staple. Carcass feeds Monday's stock.", 2, 90, 620, 52,
    [
      { id: "i-whole-chicken", q: pcs(1) },
      { id: "i-garlic", q: pcs(1) },
      { id: "i-onion", q: pcs(1) }
    ],
    ["Dry-brine bird, 425°F for ~75 min.", "Rest 15. Strip the frame — carcass to the stock pot."],
    ["roast", "sunday"]),
  recipe("r-carcass-stock", "Pressure-cooker chicken stock", "Carcass → 1.5L stock for the braise and woks.", 4, 60, 30, 3,
    [{ id: "i-chicken-carcass", q: pcs(1) }, { id: "i-onion", q: pcs(1) }],
    ["Carcass + onion + water in the Breville.", "High pressure 45 min, strain, jar."],
    ["prep", "stock"]),
  recipe("r-chuck-braise", "Dutch-oven chuck braise", "The weekly backbone: 4 portions across the week.", 4, 200, 540, 45,
    [
      { id: "i-chuck-roast", q: g(1400) },
      { id: "i-onion", q: pcs(2) },
      { id: "i-tomato-sauce", q: ml(400) },
      { id: "i-garlic", q: pcs(1) }
    ],
    ["Sear the chuck hard on all sides.", "Aromatics, passata, splash of Monday's stock.", "Low oven 3h until pull-apart. Portion ×4."],
    ["braise", "batch"]),
  recipe("r-braise-rigatoni", "Braise rigatoni", "Reheat night: braise portion + fresh rigatoni.", 1, 20, 620, 44,
    [{ id: "i-rigatoni", q: g(110) }],
    ["Boil rigatoni.", "Warm a braise portion, toss with pasta water until glossy."],
    ["reheat", "pasta"]),
  recipe("r-braise-tacos", "Braise tacos", "Reheat night: braise portion, charred tortillas.", 1, 15, 560, 40,
    [{ id: "i-tortillas", q: pcs(3) }, { id: "i-onion", q: pcs(1), note: "quick-pickled" }],
    ["Crisp the braise in a pan.", "Char tortillas, build with pickled onion."],
    ["reheat", "tacos"]),
  recipe("r-pad-krapow", "Pad krapow (freezer chicken)", "Wok night on burn-down chicken breasts.", 1, 20, 580, 46,
    [
      { id: "i-chicken-breast", q: g(300), note: "thawed from freezer" },
      { id: "i-jasmine-rice", q: g(80), note: "dry" },
      { id: "i-basil", q: pcs(1) },
      { id: "i-chili", q: pcs(3) },
      { id: "i-fish-sauce", q: ml(15) },
      { id: "i-dark-soy", q: ml(10) },
      { id: "i-eggs", q: pcs(1), note: "fried on top" }
    ],
    ["Rice on.", "Smash garlic + chilies.", "Wok screaming hot: chicken, sauce, basil off-heat.", "Fried egg on top."],
    ["wok", "thai", "burn-down"]),
  recipe("r-beef-broccoli", "Beef & broccoli (patty beef)", "Wok night on broken-up burger patties.", 1, 20, 590, 42,
    [
      { id: "i-ground-beef", q: g(300), note: "patties broken up" },
      { id: "i-broccoli", q: g(200) },
      { id: "i-jasmine-rice", q: g(80), note: "dry" },
      { id: "i-oyster", q: ml(20) },
      { id: "i-soy", q: ml(15) },
      { id: "i-garlic", q: pcs(1) }
    ],
    ["Rice on. Velvet-ish the beef with a soy toss.", "Wok: beef out, broccoli blistered, sauce, recombine."],
    ["wok", "chinese", "burn-down"]),
  recipe("r-salmon-rice", "Salmon, rice, greens", "Corner-fishmonger salmon, crispy skin.", 1, 25, 560, 42,
    [
      { id: "i-salmon", q: g(200) },
      { id: "i-jasmine-rice", q: g(80), note: "dry" },
      { id: "i-broccoli", q: g(150) },
      { id: "i-soy", q: ml(10) }
    ],
    ["Rice on. Salmon skin-down in a cold pan → medium.", "Steam greens, soy drizzle."],
    ["fish", "heart-health"]),
  recipe("r-chicken-wrap", "Roast chicken wrap", "Lunch from Sunday's bird.", 1, 10, 480, 38,
    [{ id: "i-tortillas", q: pcs(2) }, { id: "i-greek-yogurt", q: g(50), note: "ranch-ish sauce" }],
    ["Shredded roast chicken, sauce, wrap, done."],
    ["lunch", "no-cook"]),
  recipe("r-creami-choc-pb", "Creami: chocolate PB", "Nightly pint, spun ahead.", 1, 10, 250, 28,
    [
      { id: "i-milk", q: ml(300) },
      { id: "i-protein-powder", q: g(20), note: "chocolate" },
      { id: "i-sf-pudding", q: pcs(1), note: "half sachet" }
    ],
    ["Whisk, freeze 24h, spin."],
    ["dessert", "creami"]),
  recipe("r-creami-cheesecake", "Creami: cheesecake", "The other rotation flavor.", 1, 10, 240, 26,
    [
      { id: "i-milk", q: ml(250) },
      { id: "i-greek-yogurt", q: g(100) },
      { id: "i-protein-powder", q: g(20), note: "vanilla" },
      { id: "i-sf-pudding", q: pcs(1), note: "cheesecake, half sachet" }
    ],
    ["Whisk, freeze 24h, spin."],
    ["dessert", "creami"])
]

// ---- the week: Sunday 2026-07-19 .. Saturday 2026-07-25 ----
const W = "2026-07-19"
const day = (offset: number) => {
  const d = new Date(`${W}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + offset)
  return makeDateISO(d.toISOString().slice(0, 10))
}

let mealSeq = 0
const meal = (offset: number, slot: "breakfast" | "lunch" | "dinner" | "dessert", recipeId: string, cookKind: "cook" | "reheat" | "no-cook" | "prep", portions = 1) => ({
  id: makeMealId(`m-w1-${++mealSeq}`),
  date: day(offset),
  slot,
  recipeId: makeRecipeId(recipeId),
  cookKind,
  portions: makePortionCount(portions),
  state: { _tag: "Planned" as const }
})

const MEALS = [
  // breakfasts: proats daily
  ...[0, 1, 2, 3, 4, 5, 6].map((d) => meal(d, "breakfast", "r-proats", "no-cook")),
  // desserts: creami nightly, rotating
  ...[0, 1, 2, 3, 4, 5, 6].map((d) =>
    meal(d, "dessert", d % 2 === 0 ? "r-creami-choc-pb" : "r-creami-cheesecake", "no-cook")
  ),
  // lunches: roast-chicken wraps early week, braise/leftovers late
  meal(1, "lunch", "r-chicken-wrap", "no-cook"),
  meal(2, "lunch", "r-chicken-wrap", "no-cook"),
  meal(3, "lunch", "r-chicken-wrap", "no-cook"),
  meal(4, "lunch", "r-braise-tacos", "reheat"),
  meal(5, "lunch", "r-chicken-wrap", "no-cook"),
  meal(6, "lunch", "r-braise-rigatoni", "reheat"),
  // dinners
  meal(0, "dinner", "r-roast-chicken", "cook", 2), // Sunday roast, 1 leftover for wraps
  meal(1, "dinner", "r-chuck-braise", "cook", 4), // Monday braise → 3 banked portions
  meal(2, "dinner", "r-salmon-rice", "cook"), // Tuesday: fish walk same day
  meal(3, "dinner", "r-pad-krapow", "cook"), // Wednesday wok (thaw Tue)
  meal(4, "dinner", "r-braise-rigatoni", "reheat"),
  meal(5, "dinner", "r-beef-broccoli", "cook"), // Friday wok (thaw Thu)
  meal(6, "dinner", "r-braise-tacos", "reheat")
]

const task = (id: string, offset: number, title: string, details?: string, dependsOn?: string) => ({
  id: makeTaskId(id),
  date: day(offset),
  title,
  ...(details ? { details } : {}),
  ...(dependsOn ? { dependsOn: makeTaskId(dependsOn) } : {}),
  state: { _tag: "Open" as const }
})

const TASKS = [
  task("t-butcher", 0, "Butcher the whole chicken", "Bird from the butcher walk. Carcass to a bag for tomorrow's stock."),
  task("t-creami-1", 0, "Whisk & freeze 2 Creami pints", "Chocolate PB + cheesecake — spinning starts tomorrow."),
  task("t-stock", 1, "Pressure-cook carcass stock", "Breville, 45 min high. Feeds the braise.", "t-butcher"),
  task("t-braise", 1, "Dutch-oven chuck braise", "Uses today's stock. Portion ×4 when cool.", "t-stock"),
  task("t-fishwalk", 2, "Walk to the fishmonger", "1 salmon fillet ~200g for tonight."),
  task("t-thaw-chicken", 2, "Move 1 chicken breast bag freezer → fridge", "For Wednesday's pad krapow."),
  task("t-creami-2", 3, "Whisk & freeze 2 more Creami pints"),
  task("t-thaw-beef", 4, "Move 2 patties freezer → fridge", "For Friday's beef & broccoli.")
]

const protocol = RpcClient.layerProtocolHttp({ url: `${URL}/rpc` }).pipe(
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(RpcSerialization.layerNdjson)
)

const program = Effect.gen(function* () {
  const client = yield* RpcClient.make(MealOpsRpcs)

  yield* client.guidanceUpdate({
    value: {
      calorieTarget: makeKcal(1800),
      proteinTarget: makeProteinGrams(140),
      guidance:
        "No shellfish. Salmon is the only fish. Loves steak (ribeye weekly-ish, chuck braise), wok/asian cooking, sushi, white rice only (no brown). Coke Zero constant — fine. Proats every morning (Proats brand style), Ninja Creami dessert nightly. Heart health matters: fiber up, lean cuts mostly, salmon 1-2x/week. BURN DOWN THE FREEZER: chicken breasts and burger patties first. 3-4 no-cook nights/week via braise & leftovers."
    }
  })

  yield* client.householdSave({
    household: {
      id: makeHouseholdId("h-keulen"),
      members: [{ id: makeUserId("u-shane"), name: "Shane", email: makeEmail("shane.keulen@gmail.com") }]
    }
  })

  // vendors are user data: this household's ways of getting food
  const VENDORS = [
    { id: makeVendorId("voila"), name: "Voilà", method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2) } as const },
    { id: makeVendorId("butcher"), name: "Butcher", method: { _tag: "WalkUp" } as const },
    { id: makeVendorId("fishmonger"), name: "Fishmonger", method: { _tag: "WalkUp" } as const }
  ]
  for (const v of VENDORS) yield* client.vendorSave({ vendor: v })

  for (const i of INGREDIENTS) yield* client.ingredientSave({ ingredient: i })
  for (const s of BOOTSTRAP_STOCK) yield* client.pantryArrived({ item: s })
  for (const r of RECIPES) yield* client.recipeSave({ recipe: r })

  const draft = yield* client.planDraft({
    plan: {
      id: makePlanId("p-2026-07-19"),
      weekStart: makeWeekStart(W),
      status: "draft",
      theme: "Week 1: freezer burn-down, braise backbone, Thai/Chinese woks",
      meals: MEALS,
      tasks: TASKS,
      orders: []
    }
  })

  const withOrders = yield* client.ordersPropose({
    planId: draft.id,
    today: makeDateISO(W)
  })

  const active = yield* client.planActivate({ planId: draft.id })

  yield* client.journalLog({
    note: {
      id: makeNoteId("n-seed-w1"),
      at: makeDateTimeMinute("2026-07-16 04:00"),
      author: "agent",
      text: "Seeded week 1 (Jul 19–25): Sunday bird + Monday braise backbone, two burn-down wok nights (freezer chicken Wed, patty beef Fri), salmon Tuesday off the corner walk, Creami nightly. Orders derived net of pantry. Targets 1800/140 per guidance.",
      tags: ["plan", "week-1"]
    }
  })

  console.log(`plan ${active.id} ACTIVE — ${active.meals.length} meals, ${active.tasks.length} tasks`)
  for (const o of withOrders.orders) {
    console.log(`  order [${o.vendor}] by ${o.orderBy}: ${o.items.length} items`)
  }
})

await Effect.runPromise(
  program.pipe(Effect.provide(protocol), Effect.scoped) as Effect.Effect<void, never>
)
console.log("SEED COMPLETE")
