import { createTheme, type CSSVariablesResolver, type MantineColorsTuple, type MantineTheme } from "@mantine/core"
import { PALETTES, paletteDark, paletteTuples, type PaletteKey } from "./palettes.ts"

/**
 * MealOps design tokens — DIRECTION.md made real.
 *
 * Light-first: soft ground, white cards, hairline borders. One accent does the
 * interactive work; "sage" = good/in-stock, "amber" = low/due, red only for
 * out/overdue. Serif display (Fraunces) for titles; Inter for everything else.
 *
 * The four color names are ROLES, not hues: every palette in the registry
 * fills terracotta/sage/amber/stone with its own tuples, so the entire app
 * restyles from a single `buildTheme(paletteKey)`.
 */

export const buildTokens = (key: PaletteKey) => {
  const p = PALETTES[key]
  return {
    palette: key,
    ground: p.ground,
    card: p.card,
    border: p.border,
    ink: p.ink,
    inkSoft: p.inkSoft,
    serif: "'Fraunces Variable', Georgia, 'Times New Roman', serif",
    sans: "'Inter Variable', Inter, -apple-system, BlinkMacSystemFont, sans-serif",
    /** Semantic assignments — desaturated, few, palette-relative. */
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
}

export const tokens = buildTokens("hearth")

export type MacroKey = keyof typeof tokens.macro
export type StockLocation = keyof typeof tokens.stockLocation
export type VendorKey = keyof typeof tokens.vendor
export type OrderStatusKey = keyof typeof tokens.orderStatus
export type IngredientCategoryKey = keyof typeof tokens.ingredientCategory

/**
 * Scheme-aware surface variables. Mantine paints body/cards from
 * --mantine-color-body / -default*; overriding them per scheme makes every
 * palette carry its own light AND dark surfaces.
 */
export const surfaceResolver = (key: PaletteKey): CSSVariablesResolver => {
  const p = PALETTES[key]
  const d = paletteDark(p)
  return () => ({
    variables: {},
    light: {
      "--mantine-color-body": p.ground,
      "--mantine-color-default": p.card,
      "--mantine-color-default-border": p.border,
      "--mantine-color-text": p.ink,
      "--mantine-color-dimmed": p.inkSoft
    },
    dark: {
      "--mantine-color-body": d.ground,
      "--mantine-color-default": d.card,
      "--mantine-color-default-border": d.border
    }
  })
}

export const buildTheme = (key: PaletteKey) => {
  const p = PALETTES[key]
  const t = paletteTuples(p)
  const colors: Record<string, MantineColorsTuple> = {
    terracotta: t.accent,
    sage: t.good,
    amber: t.warn,
    stone: t.neutral
  }
  const built = buildTokens(key)
  return createTheme({
    primaryColor: "terracotta",
    primaryShade: 5,
    colors,
    defaultRadius: "md",
    fontFamily: built.sans,
    headings: {
      fontFamily: built.serif,
      fontWeight: "600"
    },
    components: {
      Badge: { defaultProps: { variant: "light", radius: "sm" } },
      Card: {
        defaultProps: { withBorder: true, radius: "lg", padding: "lg" },
        styles: {
          root: {
            backgroundColor: `light-dark(${p.card}, ${paletteDark(p).card})`,
            borderColor: `light-dark(${p.border}, ${paletteDark(p).border})`
          }
        }
      },
      Divider: { styles: { root: { borderColor: `light-dark(${p.border}, ${paletteDark(p).border})` } } }
    },
    other: { tokens: built }
  })
}

export const mealopsTheme = buildTheme("hearth")

export type { MantineTheme }
export { PALETTES, paletteKeys, type Palette, type PaletteKey } from "./palettes.ts"
