import { Schema } from "effect"
import {
  Count,
  DateISO,
  DateTimeMinute,
  Email,
  Grams,
  HouseholdId,
  IngredientId,
  Kcal,
  LeadTimeDays,
  MealId,
  Millilitres,
  NoteId,
  OrderId,
  PlanId,
  PortionCount,
  ProteinGrams,
  RecipeId,
  StockItemId,
  TaskId,
  UserId,
  VendorId,
  WeekStart
} from "./primitives.ts"

// ---------- shared vocabulary ----------
export const StockLocation = Schema.Literals(["fridge", "freezer", "pantry"])
export type StockLocation = typeof StockLocation.Type

/**
 * How food actually gets into the house. Everyone needs at least one way;
 * the union says which kind. Lead time exists ONLY on the Delivery arm —
 * a walk-up with a lead time is unrepresentable.
 */
export const AcquisitionMethod = Schema.Union([
  Schema.TaggedStruct("Delivery", { leadTimeDays: LeadTimeDays }),
  Schema.TaggedStruct("WalkUp", {}),
  Schema.TaggedStruct("SelfSourced", { note: Schema.optionalKey(Schema.String) })
])
export type AcquisitionMethod = typeof AcquisitionMethod.Type

/** A vendor is USER DATA, not vocabulary: each household defines its own. */
export const Vendor = Schema.Struct({
  id: VendorId,
  name: Schema.String.check(Schema.isNonEmpty()),
  method: AcquisitionMethod
})
export type Vendor = typeof Vendor.Type

export const MealSlot = Schema.Literals(["breakfast", "lunch", "dinner", "dessert", "snack"])
export type MealSlot = typeof MealSlot.Type

export const CookKind = Schema.Literals(["cook", "reheat", "no-cook", "prep"])
export type CookKind = typeof CookKind.Type

/** A quantity in the unit an ingredient is naturally measured in. */
export const Quantity = Schema.Union([
  Schema.TaggedStruct("Mass", { grams: Grams }),
  Schema.TaggedStruct("Volume", { millilitres: Millilitres }),
  Schema.TaggedStruct("Pieces", { count: Count })
])
export type Quantity = typeof Quantity.Type

// ---------- household ----------
export const Member = Schema.Struct({
  id: UserId,
  name: Schema.String.check(Schema.isNonEmpty()),
  email: Email
})
export type Member = typeof Member.Type

export const Household = Schema.Struct({
  id: HouseholdId,
  members: Schema.Array(Member)
})
export type Household = typeof Household.Type

/** Appearance preference — palette keys mirror the UI registry in packages/ui/src/palettes.ts. */
export const PaletteKey = Schema.Literals([
  "hearth",
  "olive-grove",
  "ink-brass",
  "aubergine",
  "forest-linen",
  "slate-saffron",
  "espresso",
  "fig",
  "matcha",
  "oxblood",
  "coastal-fog",
  "juniper",
  "sandstone",
  "porcelain-teal",
  "midnight-plum"
])
export type PaletteKey = typeof PaletteKey.Type

export const AppearanceSettings = Schema.Struct({
  palette: PaletteKey,
  colorScheme: Schema.Literals(["light", "dark", "auto"])
})
export type AppearanceSettings = typeof AppearanceSettings.Type

/** The agent's only memory: everything it needs to plan a week. */
export const PlanningGuidance = Schema.Struct({
  calorieTarget: Kcal,
  proteinTarget: ProteinGrams,
  guidance: Schema.String
})
export type PlanningGuidance = typeof PlanningGuidance.Type

// ---------- catalog ----------
export const IngredientCategory = Schema.Literals([
  "produce",
  "protein",
  "dairy",
  "grain",
  "sauce",
  "spice",
  "frozen",
  "staple",
  "other"
])
export type IngredientCategory = typeof IngredientCategory.Type

export const Ingredient = Schema.Struct({
  id: IngredientId,
  name: Schema.String.check(Schema.isNonEmpty()),
  defaultLocation: StockLocation,
  /** Shopping/browsing category; absent means uncategorized. */
  category: Schema.optionalKey(IngredientCategory),
  /** Where this ingredient is normally bought; absent = ambient/anywhere. */
  preferredVendor: Schema.optionalKey(VendorId),
  /** Par level for staples; absent for non-staples. */
  parLevel: Schema.optionalKey(Quantity)
})
export type Ingredient = typeof Ingredient.Type

export const RecipeIngredient = Schema.Struct({
  ingredientId: IngredientId,
  quantity: Quantity,
  note: Schema.optionalKey(Schema.String)
})
export type RecipeIngredient = typeof RecipeIngredient.Type

export const MacrosPerServing = Schema.Struct({
  kcal: Kcal,
  protein: ProteinGrams
})
export type MacrosPerServing = typeof MacrosPerServing.Type

export const Recipe = Schema.Struct({
  id: RecipeId,
  name: Schema.String.check(Schema.isNonEmpty()),
  summary: Schema.optionalKey(Schema.String),
  servings: PortionCount,
  totalMinutes: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isGreaterThan(0))),
  ingredients: Schema.Array(RecipeIngredient).check(Schema.isMinLength(1)),
  steps: Schema.Array(Schema.String.check(Schema.isNonEmpty())).check(Schema.isMinLength(1)),
  macrosPerServing: Schema.optionalKey(MacrosPerServing),
  reheatOf: Schema.optionalKey(RecipeId),
  tags: Schema.Array(Schema.String)
})
export type Recipe = typeof Recipe.Type

// ---------- pantry ----------

/** Raw ingredient on hand. Never a leftover — that's the other arm. */
export const IngredientStock = Schema.TaggedStruct("IngredientStock", {
  id: StockItemId,
  ingredientId: IngredientId,
  location: StockLocation,
  quantity: Quantity,
  /** Set when the app should push to use this up (freezer burn-down). */
  eatMeDown: Schema.Boolean,
  note: Schema.optionalKey(Schema.String)
})
export type IngredientStock = typeof IngredientStock.Type

/**
 * A cooked portion bank. Points at the RECIPE that produced it — no ghost
 * ingredient ids. A pantry-shelf leftover is unrepresentable.
 */
export const Leftover = Schema.TaggedStruct("Leftover", {
  id: StockItemId,
  recipeId: RecipeId,
  portions: PortionCount,
  cookedOn: DateISO,
  location: Schema.Literals(["fridge", "freezer"])
})
export type Leftover = typeof Leftover.Type

export const StockHolding = Schema.Union([IngredientStock, Leftover])
export type StockHolding = typeof StockHolding.Type

/** Read model for the pantry status rail: how urgently an ingredient is running out. */
export const DepletionTier = Schema.Literals(["low-now", "low-during-week", "low-after-week"])
export type DepletionTier = typeof DepletionTier.Type

export const DepletionLine = Schema.Struct({
  ingredientId: IngredientId,
  name: Schema.String,
  tier: DepletionTier,
  available: Quantity,
  projected: Quantity,
  needed: Quantity
})
export type DepletionLine = typeof DepletionLine.Type

// ---------- planning aggregate ----------

/** Cooking is an event: once it happens, the model remembers when. */
export const CookState = Schema.Union([
  Schema.TaggedStruct("Planned", {}),
  Schema.TaggedStruct("Cooked", { on: DateISO })
])
export type CookState = typeof CookState.Type

export const PlannedMeal = Schema.Struct({
  id: MealId,
  date: DateISO,
  slot: MealSlot,
  recipeId: RecipeId,
  cookKind: CookKind,
  portions: PortionCount,
  state: CookState
})
export type PlannedMeal = typeof PlannedMeal.Type

export const TaskState = Schema.Union([
  Schema.TaggedStruct("Open", {}),
  Schema.TaggedStruct("Done", {})
])
export type TaskState = typeof TaskState.Type

export const PrepTask = Schema.Struct({
  id: TaskId,
  date: DateISO,
  title: Schema.String.check(Schema.isNonEmpty()),
  details: Schema.optionalKey(Schema.String),
  /** Upstream task in the prep chain that must complete first. */
  dependsOn: Schema.optionalKey(TaskId),
  state: TaskState
})
export type PrepTask = typeof PrepTask.Type

export const OrderItem = Schema.Struct({
  ingredientId: IngredientId,
  quantity: Quantity,
  note: Schema.optionalKey(Schema.String),
  received: Schema.Boolean
})
export type OrderItem = typeof OrderItem.Type

/**
 * An order's life, one arm per stage. An ETA exists only once the order is
 * placed; an arrival date exists exactly when it arrived — a proposed order
 * with an ETA or an arrived order without a date is unrepresentable.
 */
export const OrderState = Schema.Union([
  Schema.TaggedStruct("Proposed", {}),
  Schema.TaggedStruct("Placed", { eta: Schema.optionalKey(DateISO) }),
  Schema.TaggedStruct("Arrived", { on: DateISO })
])
export type OrderState = typeof OrderState.Type

export const VendorOrder = Schema.Struct({
  id: OrderId,
  vendor: VendorId,
  state: OrderState,
  orderBy: DateISO,
  items: Schema.Array(OrderItem).check(Schema.isMinLength(1)),
  notes: Schema.optionalKey(Schema.String)
})
export type VendorOrder = typeof VendorOrder.Type

export const PlanStatus = Schema.Literals(["draft", "active", "done"])
export type PlanStatus = typeof PlanStatus.Type

const dayOffset = (weekStart: string, date: string): number =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${weekStart}T00:00:00Z`)) / 86_400_000)

const allUnique = (ids: ReadonlyArray<string>): boolean => new Set(ids).size === ids.length

/** Aggregate root: one week of eating, prepping, and buying. */
export const WeekPlan = Schema.Struct({
  id: PlanId,
  weekStart: WeekStart,
  status: PlanStatus,
  theme: Schema.String,
  meals: Schema.Array(PlannedMeal),
  tasks: Schema.Array(PrepTask),
  orders: Schema.Array(VendorOrder)
}).check(
  Schema.makeFilter(
    (p: { weekStart: string; meals: ReadonlyArray<{ date: string }> }) =>
      p.meals.every((m) => {
        const d = dayOffset(p.weekStart, m.date)
        return d >= 0 && d <= 6
      }) || "every meal date must fall within the plan week"
  ),
  Schema.makeFilter(
    (p: { weekStart: string; tasks: ReadonlyArray<{ date: string }> }) =>
      p.tasks.every((t) => {
        const d = dayOffset(p.weekStart, t.date)
        return d >= -7 && d <= 6
      }) || "every task date must fall within the plan week or the seven days before it"
  ),
  Schema.makeFilter(
    (p: {
      meals: ReadonlyArray<{ id: string }>
      tasks: ReadonlyArray<{ id: string }>
      orders: ReadonlyArray<{ id: string }>
    }) =>
      (allUnique(p.meals.map((m) => m.id)) &&
        allUnique(p.tasks.map((t) => t.id)) &&
        allUnique(p.orders.map((o) => o.id))) ||
      "meal, task, and order ids must be unique within the plan"
  ),
  Schema.makeFilter(
    (p: { tasks: ReadonlyArray<{ id: string; dependsOn?: string }> }) => {
      const ids = new Set(p.tasks.map((t) => t.id))
      return (
        p.tasks.every((t) => t.dependsOn === undefined || ids.has(t.dependsOn)) ||
        "task dependsOn must reference a task in the plan"
      )
    }
  )
)
export type WeekPlan = typeof WeekPlan.Type

// ---------- journal ----------
export const NoteAuthor = Schema.Literals(["user", "agent"])
export type NoteAuthor = typeof NoteAuthor.Type

export const JournalNote = Schema.Struct({
  id: NoteId,
  at: DateTimeMinute,
  author: NoteAuthor,
  text: Schema.String.check(Schema.isNonEmpty()),
  tags: Schema.Array(Schema.String)
})
export type JournalNote = typeof JournalNote.Type

// ---------- decoders ----------
export const decodeWeekPlan = Schema.decodeUnknownSync(WeekPlan)
export const decodeRecipe = Schema.decodeUnknownSync(Recipe)
export const decodeStockHolding = Schema.decodeUnknownSync(StockHolding)
export const decodeHousehold = Schema.decodeUnknownSync(Household)
export const decodeJournalNote = Schema.decodeUnknownSync(JournalNote)
export const decodePlanningGuidance = Schema.decodeUnknownSync(PlanningGuidance)
