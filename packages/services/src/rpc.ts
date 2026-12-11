import { Effect, Schema } from "effect"
import { Rpc, RpcGroup } from "effect/unstable/rpc"
import {
  AppearanceSettings as AppearanceSchema,
  DepletionLine as DepletionLineSchema,
  Household as HouseholdSchema,
  Quantity as QuantitySchema,
  Ingredient as IngredientSchema,
  JournalDraft as JournalDraftSchema,
  JournalNote as JournalNoteSchema,
  PlanningGuidance as GuidanceSchema,
  DayItem as DayItemSchema,
  PrepItem as PrepItemSchema,
  Recipe as RecipeSchema,
  StockHolding as StockHoldingSchema,
  WeekPlan as WeekPlanSchema,
  Vendor as VendorSchema
} from "@mealops/domain/entities"
import {
  DateISO,
  MealId,
  OrderId,
  PlanId,
  RecipeId,
  StockItemId,
  TaskId,
  VendorId
} from "@mealops/domain/primitives"
import { RecipeCatalog, HouseholdService, Journal, Vendors } from "./catalog.ts"
import { MealChangeSchema, SlipOutcomeSchema } from "./planning.ts"
import { Guidance } from "./guidance.ts"
import { Kitchen } from "./kitchen.ts"
import { Appearance } from "./appearance.ts"
import { Forecast } from "./forecast.ts"
import { Pantry } from "./pantry.ts"
import { Planning } from "./planning.ts"
import { Procurement } from "./procurement.ts"

export class RpcFailure extends Schema.TaggedErrorClass<RpcFailure>("mealops/RpcFailure")("RpcFailure", {
  reason: Schema.String,
  detail: Schema.optionalKey(Schema.String)
}) {}

const failWith = <E extends { _tag: string }>(error: E) => {
  const { _tag, ...props } = { ...error }
  const detail = JSON.stringify(props)

  return Effect.fail(
    new RpcFailure({ reason: error._tag, ...(detail === "{}" ? {} : { detail }) })
  )
}

export const MealOpsRpcs = RpcGroup.make(

  Rpc.make("guidanceRead", { success: GuidanceSchema }),
  Rpc.make("guidanceUpdate", { payload: { value: GuidanceSchema }, success: GuidanceSchema }),

  Rpc.make("planDraft", { payload: { plan: WeekPlanSchema }, success: WeekPlanSchema, error: RpcFailure }),
  Rpc.make("planActivate", { payload: { planId: PlanId }, success: WeekPlanSchema, error: RpcFailure }),
  Rpc.make("planFor", { payload: { date: DateISO }, success: WeekPlanSchema, error: RpcFailure }),
  Rpc.make("planAll", { success: Schema.Array(WeekPlanSchema) }),
  Rpc.make("planAddTask", {
    payload: { planId: PlanId, task: PrepItemSchema },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planAddItem", {
    payload: { planId: PlanId, item: DayItemSchema },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planRemoveTask", {
    payload: { planId: PlanId, taskId: TaskId },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planRemoveMeal", {
    payload: { planId: PlanId, mealId: MealId },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planSwapMeal", {
    payload: { planId: PlanId, mealId: MealId, change: MealChangeSchema },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planReschedule", {
    payload: { planId: PlanId, itemId: Schema.String, toDate: DateISO },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("planSlipDay", {
    payload: { planId: PlanId, fromDate: DateISO, byDays: Schema.Number },
    success: SlipOutcomeSchema,
    error: RpcFailure
  }),

  Rpc.make("pantryAll", { success: Schema.Array(StockHoldingSchema) }),
  Rpc.make("pantryForecast", { payload: { date: DateISO }, success: Schema.Array(DepletionLineSchema) }),
  Rpc.make("pantryArrived", { payload: { item: StockHoldingSchema }, success: StockHoldingSchema }),
  Rpc.make("pantryTransform", {
    payload: { sourceId: StockItemId, products: Schema.Array(StockHoldingSchema) },
    success: Schema.Array(StockHoldingSchema),
    error: RpcFailure
  }),
  Rpc.make("pantryCorrect", {
    payload: { id: StockItemId, quantity: QuantitySchema },
    success: Schema.NullOr(StockHoldingSchema),
    error: RpcFailure
  }),

  Rpc.make("kitchenCook", {
    payload: { planId: PlanId, mealId: MealId, date: DateISO },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("kitchenMake", {
    payload: { planId: PlanId, makeId: TaskId, date: DateISO },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("kitchenCompleteTask", {
    payload: { planId: PlanId, taskId: TaskId },
    success: WeekPlanSchema,
    error: RpcFailure
  }),

  Rpc.make("ordersPropose", {
    payload: { planId: PlanId, today: DateISO },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("orderPlaced", {
    payload: { planId: PlanId, orderId: OrderId, eta: Schema.optionalKey(DateISO) },
    success: WeekPlanSchema,
    error: RpcFailure
  }),
  Rpc.make("orderArrived", {
    payload: { planId: PlanId, orderId: OrderId, date: DateISO },
    success: WeekPlanSchema,
    error: RpcFailure
  }),

  Rpc.make("recipesAll", { success: Schema.Array(RecipeSchema) }),
  Rpc.make("recipeSave", { payload: { recipe: RecipeSchema }, success: RecipeSchema }),
  Rpc.make("recipeRemove", { payload: { id: RecipeId }, error: RpcFailure }),
  Rpc.make("ingredientsAll", { success: Schema.Array(IngredientSchema) }),
  Rpc.make("ingredientSave", { payload: { ingredient: IngredientSchema }, success: IngredientSchema }),
  Rpc.make("vendorsAll", { success: Schema.Array(VendorSchema) }),
  Rpc.make("vendorSave", { payload: { vendor: VendorSchema }, success: VendorSchema }),
  Rpc.make("vendorRemove", { payload: { id: VendorId }, error: RpcFailure }),

  Rpc.make("journalLog", { payload: { draft: JournalDraftSchema }, success: JournalNoteSchema }),
  Rpc.make("journalTimeline", { success: Schema.Array(JournalNoteSchema) }),

  Rpc.make("householdRead", { success: HouseholdSchema, error: RpcFailure }),
  Rpc.make("householdSave", { payload: { household: HouseholdSchema }, success: HouseholdSchema }),

  Rpc.make("appearanceRead", { success: AppearanceSchema }),
  Rpc.make("appearanceSave", { payload: { settings: AppearanceSchema }, success: AppearanceSchema })
)

export const rpcHandlers = MealOpsRpcs.toLayer(
  Effect.gen(function* () {
    const guidance = yield* Guidance
    const planning = yield* Planning
    const pantry = yield* Pantry
    const forecast = yield* Forecast
    const kitchen = yield* Kitchen
    const procurement = yield* Procurement
    const catalog = yield* RecipeCatalog
    const vendorsSvc = yield* Vendors
    const journal = yield* Journal
    const household = yield* HouseholdService
    const appearance = yield* Appearance

    return {
      guidanceRead: () => guidance.read(),
      guidanceUpdate: ({ value }) => guidance.update(value),

      planDraft: ({ plan }) => planning.draftWeek(plan).pipe(Effect.catch(failWith)),
      planActivate: ({ planId }) => planning.activateWeek(planId).pipe(Effect.catch(failWith)),
      planFor: ({ date }) => planning.planFor(date).pipe(Effect.catch(failWith)),
      planAll: () => planning.allPlans(),
      planAddTask: ({ planId, task }) =>
        planning.addTask(planId, task).pipe(Effect.catch(failWith)),
      planAddItem: ({ planId, item }) =>
        planning.addItem(planId, item).pipe(Effect.catch(failWith)),
      planRemoveTask: ({ planId, taskId }) =>
        planning.removeTask(planId, taskId).pipe(Effect.catch(failWith)),
      planRemoveMeal: ({ planId, mealId }) =>
        planning.removeMeal(planId, mealId).pipe(Effect.catch(failWith)),
      planSwapMeal: ({ planId, mealId, change }) =>
        planning.swapMeal(planId, mealId, change).pipe(Effect.catch(failWith)),
      planReschedule: ({ planId, itemId, toDate }) =>
        planning.rescheduleItem(planId, itemId, toDate).pipe(Effect.catch(failWith)),
      planSlipDay: ({ planId, fromDate, byDays }) =>
        planning.slipDay(planId, fromDate, byDays).pipe(Effect.catch(failWith)),

      pantryAll: () => pantry.wholePantry(),
      pantryForecast: ({ date }) => forecast.depletion(date),
      pantryArrived: ({ item }) => pantry.stockArrived(item),
      pantryTransform: ({ sourceId, products }) =>
        pantry.transformStock(sourceId, products).pipe(Effect.catch(failWith)),
      pantryCorrect: ({ id, quantity }) =>
        pantry.correctStock(id, quantity).pipe(Effect.catch(failWith)),

      kitchenCook: ({ planId, mealId, date }) =>
        kitchen.cookMeal(planId, mealId, date).pipe(
          Effect.map((report) => report.plan),
          Effect.catch(failWith)
        ),
      kitchenMake: ({ planId, makeId, date }) =>
        kitchen.makeItem(planId, makeId, date).pipe(
          Effect.map((report) => report.plan),
          Effect.catch(failWith)
        ),
      kitchenCompleteTask: ({ planId, taskId }) =>
        kitchen.completeTask(planId, taskId).pipe(Effect.catch(failWith)),

      ordersPropose: ({ planId, today }) =>
        procurement.proposeOrders(planId, today).pipe(Effect.catch(failWith)),
      orderPlaced: ({ planId, orderId, eta }) =>
        procurement.markPlaced(planId, orderId, eta).pipe(Effect.catch(failWith)),
      orderArrived: ({ planId, orderId, date }) =>
        procurement.recordArrival(planId, orderId, date).pipe(Effect.catch(failWith)),

      recipesAll: () => catalog.recipes(),
      recipeSave: ({ recipe }) => catalog.saveRecipe(recipe),
      recipeRemove: ({ id }) => catalog.removeRecipe(id).pipe(Effect.catch(failWith)),
      ingredientsAll: () => catalog.ingredients(),
      ingredientSave: ({ ingredient }) => catalog.saveIngredient(ingredient),
      vendorsAll: () => vendorsSvc.vendors(),
      vendorSave: ({ vendor }) => vendorsSvc.saveVendor(vendor),
      vendorRemove: ({ id }) => vendorsSvc.removeVendor(id).pipe(Effect.catch(failWith)),

      journalLog: ({ draft }) => journal.log(draft),
      journalTimeline: () => journal.timeline(),

      householdRead: () => household.household().pipe(Effect.catch(failWith)),
      householdSave: ({ household: h }) => household.saveHousehold(h),

      appearanceRead: () => appearance.read(),
      appearanceSave: ({ settings }) => appearance.update(settings)
    }
  })
)
