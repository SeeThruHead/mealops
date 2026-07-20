import type { Quantity, VendorOrder, WeekPlan } from "@mealops/domain/entities"
import { Predicate } from "effect"
import { makeDateISO, type DateISO } from "@mealops/domain/primitives"

const forcedToday = (): string | undefined => {
  const g: unknown = globalThis
  return Predicate.hasProperty(g, "__MEALOPS_TODAY__") && Predicate.isString(g.__MEALOPS_TODAY__)
    ? g.__MEALOPS_TODAY__
    : undefined
}

export const today = (): DateISO => {
  return makeDateISO(forcedToday() ?? new Date().toLocaleDateString("en-CA"))
}

const kitchenVolume = (ml: number): string | null =>
  ml >= 5 && ml < 15 && ml % 5 === 0
    ? `${ml / 5} tsp`
    : ml >= 15 && ml <= 90 && ml % 15 === 0
      ? `${ml / 15} tbsp`
      : null

export const quantityLabel = (q: Quantity): string =>
  q._tag === "Mass"
    ? q.grams >= 1000
      ? `${(q.grams / 1000).toFixed(1)} kg`
      : `${Math.round(q.grams)} g`
    : q._tag === "Volume"
      ? q.millilitres >= 1000
        ? `${(q.millilitres / 1000).toFixed(1)} L`
        : (kitchenVolume(q.millilitres) ?? `${Math.round(q.millilitres)} ml`)
      : `${q.count}×`

export const ageDays = (from: string, to: string): number =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000))

export const ordersDueToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => o.state._tag === "Proposed" && o.orderBy <= date)

export const deliveriesToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => o.state._tag === "Placed" && o.state.eta === date)

export const orderEta = (o: VendorOrder): DateISO | undefined =>
  o.state._tag === "Placed" ? o.state.eta : o.state._tag === "Arrived" ? o.state.on : undefined

export const orderStatusKey = (o: VendorOrder): "proposed" | "placed" | "arrived" =>
  o.state._tag === "Proposed" ? "proposed" : o.state._tag === "Placed" ? "placed" : "arrived"
