import { describe, expect, it } from "vitest"
import {
  makeCount,
  makeDateISO,
  makeEmail,
  makeGrams,
  makeKcal,
  makeLeadTimeDays,
  makePortionCount,
  makeWeekStart
} from "./primitives.ts"

describe("Email", () => {
  it("accepts a real email", () => {
    expect(makeEmail("shane.keulen@gmail.com")).toBe("shane.keulen@gmail.com")
  })
  it("rejects garbage", () => {
    expect(() => makeEmail("not-an-email")).toThrow()
    expect(() => makeEmail("a b@c.com")).toThrow()
  })
})

describe("Grams", () => {
  it("accepts zero and positive amounts", () => {
    expect(makeGrams(0)).toBe(0)
    expect(makeGrams(452.5)).toBe(452.5)
  })
  it("rejects negatives and non-finite", () => {
    expect(() => makeGrams(-1)).toThrow()
    expect(() => makeGrams(Infinity)).toThrow()
  })
})

describe("Count / PortionCount", () => {
  it("Count allows zero, PortionCount does not", () => {
    expect(makeCount(0)).toBe(0)
    expect(() => makePortionCount(0)).toThrow()
    expect(makePortionCount(4)).toBe(4)
  })
  it("both reject fractions", () => {
    expect(() => makeCount(1.5)).toThrow()
    expect(() => makePortionCount(2.5)).toThrow()
  })
})

describe("LeadTimeDays", () => {
  it("accepts 0 (walk to the butcher) through 14", () => {
    expect(makeLeadTimeDays(0)).toBe(0)
    expect(makeLeadTimeDays(2)).toBe(2)
  })
  it("rejects absurd lead times", () => {
    expect(() => makeLeadTimeDays(30)).toThrow()
  })
})

describe("DateISO", () => {
  it("accepts real dates", () => {
    expect(makeDateISO("2026-07-16")).toBe("2026-07-16")
    expect(makeDateISO("2028-02-29")).toBe("2028-02-29") // leap year
  })
  it("rejects impossible dates and bad formats", () => {
    expect(() => makeDateISO("2026-02-30")).toThrow()
    expect(() => makeDateISO("2027-02-29")).toThrow() // not a leap year
    expect(() => makeDateISO("16/07/2026")).toThrow()
  })
})

describe("WeekStart", () => {
  it("accepts Sundays only", () => {
    expect(makeWeekStart("2026-07-19")).toBe("2026-07-19") // a Sunday
    expect(() => makeWeekStart("2026-07-16")).toThrow() // a Thursday
  })
})

describe("Kcal", () => {
  it("is non-negative", () => {
    expect(makeKcal(580)).toBe(580)
    expect(() => makeKcal(-10)).toThrow()
  })
})
