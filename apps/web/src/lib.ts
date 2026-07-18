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
  plan.orders.filter((o) => o.status === "proposed" && o.orderBy <= date)

export const deliveriesToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => o.status === "placed" && o.eta === date)

export const leftovers = (stock: ReadonlyArray<StockHolding>): ReadonlyArray<Leftover> =>
  stock.filter((s): s is Leftover => s._tag === "Leftover")

/** BRIDGE until mea-45uc: map a VendorId onto the legacy UI vendor keys. */
export const vendorKeyOf = (id: string): "voila" | "butcher" | "fishmonger" | "other" =>
  id === "voila" || id === "butcher" || id === "fishmonger" ? id : "other"
