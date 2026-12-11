import { OrderState, Quantity, type VendorOrder, type WeekPlan } from "@mealops/domain/entities"
import { Option, Schema } from "effect"
import { makeDateISO, type DateISO } from "@mealops/domain/primitives"

const ForcedToday = Schema.Struct({ __MEALOPS_TODAY__: Schema.String })
const decodeForcedToday = Schema.decodeUnknownOption(ForcedToday)

const forcedToday = (): string | undefined =>
  Option.getOrUndefined(Option.map(decodeForcedToday(globalThis), (g) => g.__MEALOPS_TODAY__))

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
  Quantity.match(q, {
    Mass: (mass) =>
      mass.grams >= 1000 ? `${(mass.grams / 1000).toFixed(1)} kg` : `${Math.round(mass.grams)} g`,
    Volume: (volume) =>
      volume.millilitres >= 1000
        ? `${(volume.millilitres / 1000).toFixed(1)} L`
        : (kitchenVolume(volume.millilitres) ?? `${Math.round(volume.millilitres)} ml`),
    Pieces: (pieces) => `${pieces.count}×`
  })

export const ageDays = (from: string, to: string): number =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000))

export const ordersDueToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => OrderState.isAnyOf(["Proposed"])(o.state) && o.orderBy <= date)

export const deliveriesToday = (plan: WeekPlan, date: DateISO): ReadonlyArray<VendorOrder> =>
  plan.orders.filter((o) => OrderState.isAnyOf(["Placed"])(o.state) && o.state.eta === date)

export const orderEta = (o: VendorOrder): DateISO | undefined =>
  OrderState.match(o.state, {
    Proposed: () => undefined,
    Placed: (placed) => placed.eta,
    Arrived: (arrived) => arrived.on
  })

export const orderStatusKey = (o: VendorOrder): "proposed" | "placed" | "arrived" =>
  OrderState.match(o.state, {
    Proposed: () => "proposed" as const,
    Placed: () => "placed" as const,
    Arrived: () => "arrived" as const
  })
