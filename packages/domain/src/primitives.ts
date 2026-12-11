import { Schema } from "effect"

export const Email = Schema.String.check(
  Schema.isPattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)
).pipe(Schema.brand("Email"))

export type Email = typeof Email.Type

export const UserId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("UserId"))

export type UserId = typeof UserId.Type

export const HouseholdId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("HouseholdId"))

export type HouseholdId = typeof HouseholdId.Type

export const RecipeId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("RecipeId"))

export type RecipeId = typeof RecipeId.Type

export const IngredientId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("IngredientId"))

export type IngredientId = typeof IngredientId.Type

export const StockItemId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("StockItemId"))

export type StockItemId = typeof StockItemId.Type

export const PlanId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("PlanId"))

export type PlanId = typeof PlanId.Type

export const MealId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("MealId"))

export type MealId = typeof MealId.Type

export const OrderId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("OrderId"))

export type OrderId = typeof OrderId.Type

export const VendorId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("VendorId"))

export type VendorId = typeof VendorId.Type

export const TaskId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("TaskId"))

export type TaskId = typeof TaskId.Type

export const NoteId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("NoteId"))

export type NoteId = typeof NoteId.Type

export const DayId = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("DayId"))

export type DayId = typeof DayId.Type

export const Grams = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Grams"))

export type Grams = typeof Grams.Type

export const Millilitres = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Millilitres"))

export type Millilitres = typeof Millilitres.Type

export const Count = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Count"))

export type Count = typeof Count.Type

export const PortionCount = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThan(0)
).pipe(Schema.brand("PortionCount"))

export type PortionCount = typeof PortionCount.Type

export const GramsPerMillilitre = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThan(0)
).pipe(Schema.brand("GramsPerMillilitre"))

export type GramsPerMillilitre = typeof GramsPerMillilitre.Type

export const LeadTimeDays = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 0, maximum: 14 })
).pipe(Schema.brand("LeadTimeDays"))

export type LeadTimeDays = typeof LeadTimeDays.Type

export const Kcal = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Kcal"))

export type Kcal = typeof Kcal.Type

export const ProteinGrams = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("ProteinGrams"))

export type ProteinGrams = typeof ProteinGrams.Type

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

const isRealDate = (s: string): boolean => {
  const d = new Date(`${s}T00:00:00Z`)

  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export const DateISO = Schema.String.check(
  Schema.isPattern(ISO_DATE),
  Schema.makeFilter<string>((s) => isRealDate(s) || "expected a real calendar date")
).pipe(Schema.brand("DateISO"))

export type DateISO = typeof DateISO.Type

export const DateTimeMinute = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d$/),
  Schema.makeFilter<string>(
    (s) => isRealDate(s.slice(0, 10)) || "expected a real calendar date"
  )
).pipe(Schema.brand("DateTimeMinute"))

export type DateTimeMinute = typeof DateTimeMinute.Type

export const WeekStart = Schema.String.check(
  Schema.isPattern(ISO_DATE),
  Schema.makeFilter<string>((s) => isRealDate(s) || "expected a real calendar date"),
  Schema.makeFilter<string>(
    (s) => new Date(`${s}T00:00:00Z`).getUTCDay() === 0 || "week must start on a Sunday"
  )
).pipe(Schema.brand("WeekStart"))

export type WeekStart = typeof WeekStart.Type

export const makeEmail = Schema.decodeUnknownSync(Email)
export const makeUserId = Schema.decodeUnknownSync(UserId)
export const makeHouseholdId = Schema.decodeUnknownSync(HouseholdId)
export const makeRecipeId = Schema.decodeUnknownSync(RecipeId)
export const makeIngredientId = Schema.decodeUnknownSync(IngredientId)
export const makeStockItemId = Schema.decodeUnknownSync(StockItemId)
export const makePlanId = Schema.decodeUnknownSync(PlanId)
export const makeMealId = Schema.decodeUnknownSync(MealId)
export const makeOrderId = Schema.decodeUnknownSync(OrderId)
export const makeVendorId = Schema.decodeUnknownSync(VendorId)
export const makeTaskId = Schema.decodeUnknownSync(TaskId)
export const makeNoteId = Schema.decodeUnknownSync(NoteId)
export const makeGrams = Schema.decodeUnknownSync(Grams)
export const makeMillilitres = Schema.decodeUnknownSync(Millilitres)
export const makeCount = Schema.decodeUnknownSync(Count)
export const makePortionCount = Schema.decodeUnknownSync(PortionCount)
export const makeLeadTimeDays = Schema.decodeUnknownSync(LeadTimeDays)
export const makeGramsPerMillilitre = Schema.decodeUnknownSync(GramsPerMillilitre)
export const makeKcal = Schema.decodeUnknownSync(Kcal)
export const makeProteinGrams = Schema.decodeUnknownSync(ProteinGrams)
export const makeDateISO = Schema.decodeUnknownSync(DateISO)
export const makeDateTimeMinute = Schema.decodeUnknownSync(DateTimeMinute)
export const makeWeekStart = Schema.decodeUnknownSync(WeekStart)
