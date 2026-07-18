import type {
  AppearanceSettings,
  Vendor,
  Household,
  JournalNote,
  PlanningGuidance,
  StockHolding
} from "@mealops/domain/entities"
import type { DateISO, MealId, OrderId, PlanId, StockItemId, TaskId, VendorId } from "@mealops/domain/primitives"
import { appRuntime, withClient } from "./runtime.ts"

/**
 * Mutation atoms. Each declares the reactivity keys it invalidates; query
 * atoms subscribed to those keys refetch automatically — no manual refresh.
 */

export const cookMealMut = appRuntime.fn<{ planId: PlanId; mealId: MealId; date: DateISO }>()(
  (arg) => withClient((c) => c.kitchenCook(arg)),
  { reactivityKeys: ["plan", "pantry"] }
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

export const takeLeftoverMut = appRuntime.fn<{ id: StockItemId }>()(
  (arg) => withClient((c) => c.pantryTakeLeftover(arg)),
  { reactivityKeys: ["pantry"] }
)

export const pantryArrivedMut = appRuntime.fn<{ item: StockHolding }>()(
  (arg) => withClient((c) => c.pantryArrived(arg)),
  { reactivityKeys: ["pantry"] }
)

export const journalLogMut = appRuntime.fn<{ note: JournalNote }>()(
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

export const vendorSaveMut = appRuntime.fn<{ vendor: Vendor }>()(
  (arg) => withClient((c) => c.vendorSave(arg)),
  { reactivityKeys: ["vendors"] }
)

export const vendorRemoveMut = appRuntime.fn<{ id: VendorId }>()(
  (arg) => withClient((c) => c.vendorRemove(arg)),
  { reactivityKeys: ["vendors"] }
)
