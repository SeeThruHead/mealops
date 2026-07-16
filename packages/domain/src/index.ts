export type MealSlot = "breakfast" | "lunch" | "dinner" | "dessert" | "snack"
export type CookType = "cook" | "reheat" | "no-cook" | "prep"
export type Vendor = "voila" | "butcher" | "fishmonger" | "other"
export type OrderStatus = "pending" | "ordered" | "arrived"
export type PlanStatus = "draft" | "active" | "done"
export type TaskKind = "prep" | "cook" | "order" | "reminder"

export interface Profile {
  readonly name: string
  readonly weightLb: number
  readonly heightIn: number
  readonly age: number
  readonly sex: "male" | "female"
  readonly bodyFatPct: number | null
  readonly activity: "sedentary" | "light" | "moderate" | "high"
  readonly calorieTarget: number
  readonly proteinTargetG: number
  readonly preferences: string
  readonly updatedAt: string
}

export interface Macros {
  readonly kcal: number
  readonly proteinG: number
  readonly carbsG: number
  readonly fatG: number
}

export interface Meal extends Macros {
  readonly id: number
  readonly planId: number
  readonly date: string
  readonly slot: MealSlot
  readonly title: string
  readonly description: string
  readonly recipe: string
  readonly cookType: CookType
  readonly tags: ReadonlyArray<string>
  readonly eaten: boolean
}

export interface OrderItem {
  readonly id: number
  readonly orderId: number
  readonly name: string
  readonly quantity: string
  readonly note: string
}

export interface Order {
  readonly id: number
  readonly planId: number
  readonly vendor: Vendor
  readonly orderByDate: string
  readonly etaDate: string | null
  readonly status: OrderStatus
  readonly notes: string
  readonly items: ReadonlyArray<OrderItem>
}

export interface PlanTask {
  readonly id: number
  readonly planId: number
  readonly date: string
  readonly title: string
  readonly details: string
  readonly kind: TaskKind
  readonly done: boolean
}

export interface Plan {
  readonly id: number
  readonly weekStart: string
  readonly status: PlanStatus
  readonly theme: string
  readonly notes: string
}

export interface PlanFull extends Plan {
  readonly meals: ReadonlyArray<Meal>
  readonly orders: ReadonlyArray<Order>
  readonly tasks: ReadonlyArray<PlanTask>
}

export interface WeightEntry {
  readonly id: number
  readonly date: string
  readonly weightLb: number
  readonly note: string
}

/** Payload the planning agent POSTs to create a full week in one shot. */
export interface PlanInput {
  readonly weekStart: string
  readonly theme: string
  readonly notes?: string
  readonly meals: ReadonlyArray<{
    readonly date: string
    readonly slot: MealSlot
    readonly title: string
    readonly description?: string
    readonly recipe?: string
    readonly cookType: CookType
    readonly tags?: ReadonlyArray<string>
    readonly kcal: number
    readonly proteinG: number
    readonly carbsG: number
    readonly fatG: number
  }>
  readonly orders: ReadonlyArray<{
    readonly vendor: Vendor
    readonly orderByDate: string
    readonly notes?: string
    readonly items: ReadonlyArray<{
      readonly name: string
      readonly quantity: string
      readonly note?: string
    }>
  }>
  readonly tasks: ReadonlyArray<{
    readonly date: string
    readonly title: string
    readonly details?: string
    readonly kind: TaskKind
  }>
}

export interface DaySummary {
  readonly date: string
  readonly meals: ReadonlyArray<Meal>
  readonly tasks: ReadonlyArray<PlanTask>
  readonly ordersDue: ReadonlyArray<Order>
  readonly totals: Macros
  readonly targets: { readonly kcal: number; readonly proteinG: number }
}
