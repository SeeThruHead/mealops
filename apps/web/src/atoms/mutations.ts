import type {
  AppearanceSettings,
  Ingredient,
  Vendor,
  Household,
  JournalDraft,
  PlanningGuidance,
  StockHolding
} from "@mealops/domain/entities"
import type { DateISO, MealId, OrderId, PlanId, StockItemId, TaskId, VendorId } from "@mealops/domain/primitives"
import { appRuntime, withClient } from "./runtime.ts"

export const cookMealMut = appRuntime.fn<{ planId: PlanId; mealId: MealId; date: DateISO }>()(
  (arg) => withClient((c) => c.kitchenCook(arg)),
  { reactivityKeys: ["plan", "pantry"] }
)

export const makeItemMut = appRuntime.fn<{ planId: PlanId; makeId: TaskId; date: DateISO }>()(
  (arg) => withClient((c) => c.kitchenMake(arg)),
  { reactivityKeys: ["plan", "pantry"] }
)

export const removeMealMut = appRuntime.fn<{ planId: PlanId; mealId: MealId }>()(
  (arg) => withClient((c) => c.planRemoveMeal(arg)),
  { reactivityKeys: ["plan"] }
)

export const completeTaskMut = appRuntime.fn<{ planId: PlanId; taskId: TaskId }>()(
  (arg) => withClient((c) => c.kitchenCompleteTask(arg)),
  { reactivityKeys: ["plan"] }
)

export const orderPlacedMut = appRuntime.fn<{ planId: PlanId; orderId: OrderId; eta?: DateISO }>()(
  (arg) => withClient((c) => c.orderPlaced(arg)),
  { reactivityKeys: ["plan"] }
)

export const orderArrivedMut = appRuntime.fn<{ planId: PlanId; orderId: OrderId; date: DateISO }>()(
  (arg) => withClient((c) => c.orderArrived(arg)),
  { reactivityKeys: ["plan", "pantry"] }
)

export const pantryArrivedMut = appRuntime.fn<{ item: StockHolding }>()(
  (arg) => withClient((c) => c.pantryArrived(arg)),
  { reactivityKeys: ["pantry"] }
)

export const journalLogMut = appRuntime.fn<{ draft: JournalDraft }>()(
  (arg) => withClient((c) => c.journalLog(arg)),
  { reactivityKeys: ["journal"] }
)

export const guidanceUpdateMut = appRuntime.fn<{ value: PlanningGuidance }>()(
  (arg) => withClient((c) => c.guidanceUpdate(arg)),
  { reactivityKeys: ["guidance"] }
)

export const householdSaveMut = appRuntime.fn<{ household: Household }>()(
  (arg) => withClient((c) => c.householdSave(arg)),
  { reactivityKeys: ["household"] }
)

export const appearanceSaveMut = appRuntime.fn<{ settings: AppearanceSettings }>()(
  (arg) => withClient((c) => c.appearanceSave(arg)),
  { reactivityKeys: ["appearance"] }
)

export const ingredientSaveMut = appRuntime.fn<{ ingredient: Ingredient }>()(
  (arg) => withClient((c) => c.ingredientSave(arg)),
  { reactivityKeys: ["ingredients"] }
)

export const vendorSaveMut = appRuntime.fn<{ vendor: Vendor }>()(
  (arg) => withClient((c) => c.vendorSave(arg)),
  { reactivityKeys: ["vendors"] }
)

export const vendorRemoveMut = appRuntime.fn<{ id: VendorId }>()(
  (arg) => withClient((c) => c.vendorRemove(arg)),
  { reactivityKeys: ["vendors"] }
)
