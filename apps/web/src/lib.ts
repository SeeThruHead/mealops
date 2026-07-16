import type { Quantity, StockItem, VendorOrder, WeekPlan } from "@mealops/domain/entities"
import { makeDateISO, type DateISO } from "@mealops/domain/primitives"

export const today = (): DateISO =>
  makeDateISO(new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }))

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

export const leftovers = (stock: ReadonlyArray<StockItem>): ReadonlyArray<StockItem> =>
  stock.filter((s) => s.cookedOn !== undefined)

/** The plan for `date`'s week, else the nearest upcoming plan (agent plans ahead). */
export const relevantPlan = async (
  fetchFor: (date: DateISO) => Promise<WeekPlan>,
  fetchAll: () => Promise<ReadonlyArray<WeekPlan>>,
  date: DateISO
): Promise<WeekPlan | null> => {
  try {
    return await fetchFor(date)
  } catch {
    const all = [...(await fetchAll())].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1))
    return all.find((p) => (p.weekStart as string) >= (date as string)) ?? all.at(-1) ?? null
  }
}
