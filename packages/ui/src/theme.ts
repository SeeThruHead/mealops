import { createTheme, type MantineTheme } from "@mantine/core"

/**
 * MealOps design tokens.
 *
 * Semantic color assignments (used consistently across all components):
 * - macro palette:  kcal=orange, protein=indigo, carbs=yellow, fat=pink
 * - cook types:     cook=orange, reheat=teal, no-cook=gray, prep=indigo
 * - stock location: fridge=cyan, freezer=blue, pantry=lime
 * - vendors:        voila=green, butcher=red, fishmonger=cyan, other=gray
 * - order status:   proposed=yellow, placed=blue, arrived=green
 */
export const tokens = {
  macro: {
    kcal: "orange",
    protein: "indigo",
    carbs: "yellow",
    fat: "pink"
  },
  cookType: {
    cook: "orange",
    reheat: "teal",
    "no-cook": "gray",
    prep: "indigo"
  },
  stockLocation: {
    fridge: "cyan",
    freezer: "blue",
    pantry: "lime"
  },
  vendor: {
    voila: "green",
    butcher: "red",
    fishmonger: "cyan",
    other: "gray"
  },
  orderStatus: {
    proposed: "yellow",
    placed: "blue",
    arrived: "green"
  },
  /** Age of leftovers, in days, after which they get flagged. */
  leftoverWarnAfterDays: 3
} as const

export type MacroKey = keyof typeof tokens.macro
export type StockLocation = keyof typeof tokens.stockLocation
export type VendorKey = keyof typeof tokens.vendor
export type OrderStatusKey = keyof typeof tokens.orderStatus

export const mealopsTheme = createTheme({
  primaryColor: "teal",
  defaultRadius: "md",
  fontFamily:
    "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
  headings: { fontWeight: "700" },
  components: {
    Badge: { defaultProps: { variant: "light" } },
    Card: { defaultProps: { withBorder: true, radius: "md" } }
  }
})

export type { MantineTheme }
