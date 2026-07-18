import type { Leftover, Quantity, StockHolding, VendorOrder, WeekPlan } from "@mealops/domain/entities"
import { makeDateISO, type DateISO } from "@mealops/domain/primitives"

/** Real clock, unless a test injected `__MEALOPS_TODAY__` (deterministic e2e). */
export const today = (): DateISO => {
  const forced = (globalThis as { __MEALOPS_TODAY__?: string }).__MEALOPS_TODAY__
  return makeDateISO(
    forced ?? new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" })
  )
}

export const quantityLabel = (q: Quantity): string =>
  q._tag === "Mass"
    ? q.grams >= 1000
      ? `${(q.grams / 1000).toFixed(1)} kg`
      : `${Math.round(q.grams)} g`
    : q._tag === "Volume"
      ? q.millilitres >= 1000
        ? `${(q.millilitres / 1000).toFixed(1)} L`
        : `${Math.round(q.millilitres)} ml`
      : `${q.count}×`

export const ageDays = (from: string, to: string): number =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000))

export const ordersDueToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => o.state._tag === "Proposed" && o.orderBy <= date)

export const deliveriesToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => o.state._tag === "Placed" && o.state.eta === date)

/** The date an order is expected (or arrived), when its state knows one. */
export const orderEta = (o: VendorOrder): DateISO | undefined =>
  o.state._tag === "Placed" ? o.state.eta : o.state._tag === "Arrived" ? o.state.on : undefined

/** Presentation key for order badges: the state tag, lowercased. */
export const orderStatusKey = (o: VendorOrder): "proposed" | "placed" | "arrived" =>
  o.state._tag === "Proposed" ? "proposed" : o.state._tag === "Placed" ? "placed" : "arrived"

export const leftovers = (stock: ReadonlyArray<StockHolding>): ReadonlyArray<Leftover> =>
  stock.filter((s): s is Leftover => s._tag === "Leftover")

