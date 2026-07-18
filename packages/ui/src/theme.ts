import { createTheme, type MantineColorsTuple, type MantineTheme } from "@mantine/core"

/**
 * MealOps design tokens — DIRECTION.md made real.
 *
 * Light-first: warm cream ground, white cards, hairline warm borders.
 * One accent (terracotta) does the interactive work; sage = good/in-stock,
 * amber = low/due, red only for out/overdue. Serif display (Fraunces) for
 * titles and day headers; Inter for everything else.
 */

const terracotta: MantineColorsTuple = [
  "#FBEFE9", "#F4DCD0", "#EAC0AC", "#DFA286", "#D68965",
  "#C4532D", "#B04A28", "#963F22", "#7A2E14", "#5E2510"
]

const sage: MantineColorsTuple = [
  "#EFF3EE", "#DCE5DA", "#C2D1BF", "#A7BDA3", "#8FAB8A",
  "#5F7F5C", "#547151", "#486044", "#3B4F38", "#2F402D"
]

const amber: MantineColorsTuple = [
  "#F9F1E2", "#F0E1C2", "#E5CD9B", "#DAB973", "#D0A852",
  "#C08A2D", "#AC7C28", "#926A22", "#78571C", "#5E4416"
]

const stone: MantineColorsTuple = [
  "#F7F4F0", "#EAE2D8", "#D8CCBD", "#C5B5A1", "#B3A089",
  "#8A7F73", "#7C7268", "#685F57", "#544D47", "#403B36"
]

export const tokens = {
  /** Warm cream app ground (light scheme). */
  ground: "#FAF6F0",
  card: "#FFFFFF",
  border: "#EAE2D8",
  serif: "'Fraunces Variable', Georgia, 'Times New Roman', serif",
  sans: "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, sans-serif",
  /** Semantic assignments — desaturated, few. */
  macro: { kcal: "terracotta", protein: "stone", carbs: "amber", fat: "stone" },
  cookType: { cook: "terracotta", reheat: "sage", "no-cook": "stone", prep: "amber" },
  stockLocation: { fridge: "sage", freezer: "stone", pantry: "amber" },
  vendor: { voila: "sage", butcher: "terracotta", fishmonger: "stone", other: "stone" },
  orderStatus: { proposed: "amber", placed: "stone", arrived: "sage" },
  ingredientCategory: {
    produce: "sage",
    protein: "terracotta",
    dairy: "stone",
    grain: "amber",
    sauce: "terracotta",
    spice: "amber",
    frozen: "stone",
    staple: "stone",
    other: "stone"
  },
  leftoverWarnAfterDays: 3
} as const

export type MacroKey = keyof typeof tokens.macro
export type StockLocation = keyof typeof tokens.stockLocation
export type VendorKey = keyof typeof tokens.vendor
export type OrderStatusKey = keyof typeof tokens.orderStatus
export type IngredientCategoryKey = keyof typeof tokens.ingredientCategory

export const mealopsTheme = createTheme({
  primaryColor: "terracotta",
  primaryShade: 5,
  colors: { terracotta, sage, amber, stone },
  defaultRadius: "md",
  fontFamily: tokens.sans,
  headings: {
    fontFamily: tokens.serif,
    fontWeight: "600"
  },
  components: {
    Badge: { defaultProps: { variant: "light", radius: "sm" } },
    Card: {
      defaultProps: { withBorder: true, radius: "lg", padding: "lg" },
      styles: {
        root: {
          borderColor: "light-dark(#EAE2D8, #3a352f)"
        }
      }
    },
    Divider: { styles: { root: { borderColor: "light-dark(#EAE2D8, #3a352f)" } } }
  },
  other: { tokens }
})

export type { MantineTheme }
