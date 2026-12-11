import { Schema } from "effect"
import {
  Count,
  DateISO,
  DateTimeMinute,
  Email,
  Grams,
  GramsPerMillilitre,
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

export const StockLocation = Schema.Literals(["fridge", "freezer", "pantry"])

export type StockLocation = typeof StockLocation.Type

export const AcquisitionMethod = Schema.Union([
  Schema.TaggedStruct("Delivery", {
    leadTimeDays: LeadTimeDays,

    foldBelow: Schema.optionalKey(Count)
  }),
  Schema.TaggedStruct("WalkUp", {}),
  Schema.TaggedStruct("SelfSourced", { note: Schema.optionalKey(Schema.String) })
]).pipe(Schema.toTaggedUnion("_tag"))

export type AcquisitionMethod = typeof AcquisitionMethod.Type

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

export const Quantity = Schema.Union([
  Schema.TaggedStruct("Mass", { grams: Grams }),
  Schema.TaggedStruct("Volume", { millilitres: Millilitres }),
  Schema.TaggedStruct("Pieces", { count: Count })
]).pipe(Schema.toTaggedUnion("_tag"))

export type Quantity = typeof Quantity.Type

export const Member = Schema.Struct({
  id: UserId,
  name: Schema.String.check(Schema.isNonEmpty()),
  email: Email
})

export type Member = typeof Member.Type

export const Household = Schema.Struct({
  id: HouseholdId,
  members: Schema.Array(Member),

  defaultStore: Schema.optionalKey(VendorId)
})

export type Household = typeof Household.Type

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

export const PlanningGuidance = Schema.Struct({
  calorieTarget: Kcal,
  proteinTarget: ProteinGrams,
  guidance: Schema.String
})

export type PlanningGuidance = typeof PlanningGuidance.Type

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

export const MeasurementProfile = Schema.Struct({
  density: Schema.optionalKey(GramsPerMillilitre),
  pieceMassGrams: Schema.optionalKey(Grams),
  tareGrams: Schema.optionalKey(Grams)
})

export type MeasurementProfile = typeof MeasurementProfile.Type

export const NutritionFacts = Schema.Struct({
  basis: Quantity,
  kcal: Kcal,
  proteinG: ProteinGrams,
  carbsG: Schema.optionalKey(Grams),
  fatG: Schema.optionalKey(Grams)
})

export type NutritionFacts = typeof NutritionFacts.Type

export const Ingredient = Schema.Struct({
  id: IngredientId,
  name: Schema.String.check(Schema.isNonEmpty()),
  defaultLocation: StockLocation,

  category: Schema.optionalKey(IngredientCategory),

  preferredVendor: Schema.optionalKey(VendorId),

  parLevel: Schema.optionalKey(Quantity),

  measurement: Schema.optionalKey(MeasurementProfile),

  nutrition: Schema.optionalKey(NutritionFacts)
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

export const RecipeYield = Schema.Struct({
  ingredientId: IngredientId,
  quantity: Quantity
})

export type RecipeYield = typeof RecipeYield.Type

export const Recipe = Schema.Struct({
  id: RecipeId,
  name: Schema.String.check(Schema.isNonEmpty()),
  summary: Schema.optionalKey(Schema.String),
  servings: PortionCount,

  yields: Schema.optionalKey(RecipeYield),
  totalMinutes: Schema.optionalKey(Schema.Number.check(Schema.isInt(), Schema.isGreaterThan(0))),
  ingredients: Schema.Array(RecipeIngredient).check(Schema.isMinLength(1)),
  steps: Schema.Array(Schema.String.check(Schema.isNonEmpty())).check(Schema.isMinLength(1)),
  macrosPerServing: Schema.optionalKey(MacrosPerServing),
  tags: Schema.Array(Schema.String)
})

export type Recipe = typeof Recipe.Type

export const IngredientStock = Schema.TaggedStruct("IngredientStock", {
  id: StockItemId,
  ingredientId: IngredientId,
  location: StockLocation,
  quantity: Quantity,

  note: Schema.optionalKey(Schema.String)
})

export type IngredientStock = typeof IngredientStock.Type

export const StockHolding = IngredientStock

export type StockHolding = typeof StockHolding.Type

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

export const CookState = Schema.Union([
  Schema.TaggedStruct("Planned", {}),
  Schema.TaggedStruct("Cooked", { on: DateISO })
]).pipe(Schema.toTaggedUnion("_tag"))

export type CookState = typeof CookState.Type

export const CookItem = Schema.TaggedStruct("Cook", {
  id: MealId,
  date: DateISO,
  slot: MealSlot,
  recipeId: RecipeId,
  cookKind: CookKind,
  portions: PortionCount,
  state: CookState
})

export type CookItem = typeof CookItem.Type

export const TaskState = Schema.Union([
  Schema.TaggedStruct("Open", {}),
  Schema.TaggedStruct("Done", {})
]).pipe(Schema.toTaggedUnion("_tag"))

export type TaskState = typeof TaskState.Type

export const MakeState = Schema.Union([
  Schema.TaggedStruct("Open", {}),
  Schema.TaggedStruct("Done", { on: DateISO })
]).pipe(Schema.toTaggedUnion("_tag"))

export type MakeState = typeof MakeState.Type

export const MakeItem = Schema.TaggedStruct("Make", {
  id: TaskId,
  date: DateISO,
  recipeId: RecipeId,
  batches: PortionCount,
  state: MakeState
})

export type MakeItem = typeof MakeItem.Type

export const PrepItem = Schema.TaggedStruct("Prep", {
  id: TaskId,
  date: DateISO,
  title: Schema.String.check(Schema.isNonEmpty()),
  details: Schema.optionalKey(Schema.String),

  state: TaskState
})

export type PrepItem = typeof PrepItem.Type

export const OrderItem = Schema.Struct({
  ingredientId: IngredientId,
  quantity: Quantity,
  note: Schema.optionalKey(Schema.String),
  received: Schema.Boolean
})

export type OrderItem = typeof OrderItem.Type

export const OrderState = Schema.Union([
  Schema.TaggedStruct("Proposed", {}),
  Schema.TaggedStruct("Placed", { eta: Schema.optionalKey(DateISO) }),
  Schema.TaggedStruct("Arrived", { on: DateISO })
]).pipe(Schema.toTaggedUnion("_tag"))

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

export const PLAN_HORIZON_DAYS = 13

const dayOffset = (weekStart: string, date: string): number =>
  Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${weekStart}T00:00:00Z`)) / 86_400_000)

const allUnique = (ids: ReadonlyArray<string>): boolean => new Set(ids).size === ids.length

export const DayItem = Schema.Union([CookItem, PrepItem, MakeItem]).pipe(Schema.toTaggedUnion("_tag"))

export type DayItem = typeof DayItem.Type

export const isCookItem = Schema.is(CookItem)
export const isPrepItem = Schema.is(PrepItem)
export const isMakeItem = Schema.is(MakeItem)

export const isSettled = (item: DayItem): boolean =>
  DayItem.match(item, {
    Cook: (cook) => CookState.isAnyOf(["Cooked"])(cook.state),
    Prep: (prep) => TaskState.isAnyOf(["Done"])(prep.state),
    Make: (make) => MakeState.isAnyOf(["Done"])(make.state)
  })

export const movedTo = (item: DayItem, date: DateISO): DayItem => ({ ...item, date })

export const cooksOf = (items: ReadonlyArray<DayItem>): ReadonlyArray<CookItem> =>
  items.filter(isCookItem)

export const prepsOf = (items: ReadonlyArray<DayItem>): ReadonlyArray<PrepItem> =>
  items.filter(isPrepItem)

export const makesOf = (items: ReadonlyArray<DayItem>): ReadonlyArray<MakeItem> =>
  items.filter(isMakeItem)

export const WeekPlan = Schema.Struct({
  id: PlanId,
  weekStart: WeekStart,
  status: PlanStatus,
  theme: Schema.String,
  items: Schema.Array(DayItem),
  orders: Schema.Array(VendorOrder)
}).check(
  Schema.makeFilter(
    (p: { weekStart: string; items: ReadonlyArray<DayItem> }) =>
      p.items.every((i) => {
        const d = dayOffset(p.weekStart, i.date)

        return DayItem.isAnyOf(["Cook"])(i) ? d >= 0 && d <= PLAN_HORIZON_DAYS : d >= -7 && d <= PLAN_HORIZON_DAYS
      }) ||
      `cook items must start on or after the week start and run no more than ${PLAN_HORIZON_DAYS} days past it; prep items may run up to seven days early`
  ),
  Schema.makeFilter(
    (p: {
      items: ReadonlyArray<{ id: string }>
      orders: ReadonlyArray<{ id: string }>
    }) =>
      (allUnique(p.items.map((i) => i.id)) && allUnique(p.orders.map((o) => o.id))) ||
      "item and order ids must be unique within the plan"
  )
)

export type WeekPlan = typeof WeekPlan.Type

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

export const JournalDraft = Schema.Struct({
  author: NoteAuthor,
  text: Schema.String.check(Schema.isNonEmpty()),
  tags: Schema.Array(Schema.String)
})

export type JournalDraft = typeof JournalDraft.Type

export const decodeWeekPlan = Schema.decodeUnknownSync(WeekPlan)
export const decodeRecipe = Schema.decodeUnknownSync(Recipe)
export const decodeStockHolding = Schema.decodeUnknownSync(StockHolding)
export const decodeHousehold = Schema.decodeUnknownSync(Household)
export const decodeJournalNote = Schema.decodeUnknownSync(JournalNote)
export const decodePlanningGuidance = Schema.decodeUnknownSync(PlanningGuidance)
