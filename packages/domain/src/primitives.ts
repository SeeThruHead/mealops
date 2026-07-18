import { Schema } from "effect"

/**
 * Branded primitives — the vocabulary of MealOps.
 *
 * Structural typing is deliberately defeated here: an Email is not a first
 * name, grams are not millilitres, and a week-start is not just any date.
 * Every branded value enters the system through its schema (decode) or the
 * corresponding `make*` smart constructor, which throws on invalid input.
 */

// ---------- identity ----------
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

// ---------- quantities ----------
/** Mass in grams. Non-negative, finite. */
export const Grams = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Grams"))
export type Grams = typeof Grams.Type

/** Volume in millilitres. Non-negative, finite. */
export const Millilitres = Schema.Number.check(
  Schema.isFinite(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Millilitres"))
export type Millilitres = typeof Millilitres.Type

/** Discrete count of things: 6 chicken breasts, 2 bags. Non-negative integer. */
export const Count = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThanOrEqualTo(0)
).pipe(Schema.brand("Count"))
export type Count = typeof Count.Type

/** Number of portions a cook produces or a meal consumes. Positive integer. */
export const PortionCount = Schema.Number.check(
  Schema.isInt(),
  Schema.isGreaterThan(0)
).pipe(Schema.brand("PortionCount"))
export type PortionCount = typeof PortionCount.Type

/** Days between placing an order with a vendor and having it in hand. */
export const LeadTimeDays = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 0, maximum: 14 })
).pipe(Schema.brand("LeadTimeDays"))
export type LeadTimeDays = typeof LeadTimeDays.Type

// ---------- nutrition metadata (recipe facts, not tracking) ----------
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

// ---------- time ----------
const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

const isRealDate = (s: string): boolean => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** A calendar date, YYYY-MM-DD, validated to actually exist. */
export const DateISO = Schema.String.check(
  Schema.isPattern(ISO_DATE),
  Schema.makeFilter<string>((s) => isRealDate(s) || "expected a real calendar date")
).pipe(Schema.brand("DateISO"))
export type DateISO = typeof DateISO.Type

/** A wall-clock moment to the minute, "YYYY-MM-DD HH:MM", date validated to exist. */
export const DateTimeMinute = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d$/),
  Schema.makeFilter<string>(
    (s) => isRealDate(s.slice(0, 10)) || "expected a real calendar date"
  )
).pipe(Schema.brand("DateTimeMinute"))
export type DateTimeMinute = typeof DateTimeMinute.Type

/** A DateISO that falls on a Sunday — every MealOps week starts on Sunday. */
export const WeekStart = Schema.String.check(
  Schema.isPattern(ISO_DATE),
  Schema.makeFilter<string>((s) => isRealDate(s) || "expected a real calendar date"),
  Schema.makeFilter<string>(
    (s) => new Date(`${s}T00:00:00Z`).getUTCDay() === 0 || "week must start on a Sunday"
  )
).pipe(Schema.brand("WeekStart"))
export type WeekStart = typeof WeekStart.Type

// ---------- smart constructors ----------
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
export const makeKcal = Schema.decodeUnknownSync(Kcal)
export const makeProteinGrams = Schema.decodeUnknownSync(ProteinGrams)
export const makeDateISO = Schema.decodeUnknownSync(DateISO)
export const makeDateTimeMinute = Schema.decodeUnknownSync(DateTimeMinute)
export const makeWeekStart = Schema.decodeUnknownSync(WeekStart)
