import type { MantineColorsTuple } from "@mantine/core"

/**
 * The palette registry — 15 muted, sophisticated looks for the whole app.
 *
 * Every palette fills the same four roles the components already speak:
 *   terracotta = the accent that does the interactive work
 *   sage       = good / in-stock / done
 *   amber      = low / due / attention
 *   stone      = neutral ink-adjacent chrome
 * plus the surface hexes (ground / card / border / ink). `buildTheme` in
 * theme.ts turns a palette into a MantineTheme; nothing else changes.
 */

export interface Palette {
  readonly name: string
  readonly description: string
  readonly ground: string
  readonly card: string
  readonly border: string
  readonly ink: string
  readonly inkSoft: string
  /** Role base hexes (shade 5 of the generated tuple). */
  readonly accent: string
  readonly good: string
  readonly warn: string
  readonly neutral: string
  /** Dark-scheme surfaces; generated from ink when absent. */
  readonly dark?: {
    readonly ground: string
    readonly card: string
    readonly border: string
  }
  /** Hand-tuned tuples override the generated ones (the flagship look). */
  readonly tuples?: {
    readonly accent: MantineColorsTuple
    readonly good: MantineColorsTuple
    readonly warn: MantineColorsTuple
    readonly neutral: MantineColorsTuple
  }
}

const hex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")

const mix = (a: string, b: string, t: number): string => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return `#${pa.map((v, i) => hex(v + (pb[i] - v) * t)).join("")}`
}

/** A 10-shade Mantine tuple from one base hex (base sits at index 5). */
export const shades = (base: string): MantineColorsTuple =>
  [
    mix(base, "#FFFFFF", 0.92),
    mix(base, "#FFFFFF", 0.82),
    mix(base, "#FFFFFF", 0.66),
    mix(base, "#FFFFFF", 0.48),
    mix(base, "#FFFFFF", 0.28),
    base,
    mix(base, "#000000", 0.1),
    mix(base, "#000000", 0.24),
    mix(base, "#000000", 0.4),
    mix(base, "#000000", 0.54)
  ] as unknown as MantineColorsTuple

export const PALETTES = {
  hearth: {
    name: "Hearth",
    description: "The flagship: warm cream, terracotta, herb sage.",
    ground: "#FAF6F0",
    card: "#FFFFFF",
    border: "#EAE2D8",
    ink: "#2B2622",
    inkSoft: "#8A7F73",
    accent: "#C4532D",
    good: "#5F7F5C",
    warn: "#C08A2D",
    neutral: "#8A7F73",
    dark: { ground: "#171310", card: "#211C17", border: "#3A342C" },
    tuples: {
      accent: [
        "#FBEFE9", "#F4DCD0", "#EAC0AC", "#DFA286", "#D68965",
        "#C4532D", "#B04A28", "#963F22", "#7A2E14", "#5E2510"
      ] as unknown as MantineColorsTuple,
      good: [
        "#EFF3EE", "#DCE5DA", "#C2D1BF", "#A7BDA3", "#8FAB8A",
        "#5F7F5C", "#547151", "#486044", "#3B4F38", "#2F402D"
      ] as unknown as MantineColorsTuple,
      warn: [
        "#F9F1E2", "#F0E1C2", "#E5CD9B", "#DAB973", "#D0A852",
        "#C08A2D", "#AC7C28", "#926A22", "#78571C", "#5E4416"
      ] as unknown as MantineColorsTuple,
      neutral: [
        "#F7F4F0", "#EAE2D8", "#D8CCBD", "#C5B5A1", "#B3A089",
        "#8A7F73", "#7C7268", "#685F57", "#544D47", "#403B36"
      ] as unknown as MantineColorsTuple
    }
  },
  "olive-grove": {
    name: "Olive Grove",
    description: "Olive, chalk cream, and a press of green-gold.",
    ground: "#F8F7F0",
    card: "#FFFFFF",
    border: "#E5E3D3",
    ink: "#292A20",
    inkSoft: "#84856F",
    accent: "#6B7233",
    good: "#4E7358",
    warn: "#B08D3E",
    neutral: "#84856F"
  },
  "ink-brass": {
    name: "Ink & Brass",
    description: "Near-black ink, aged brass, gallery white.",
    ground: "#F7F6F3",
    card: "#FFFFFF",
    border: "#E4E1DA",
    ink: "#1E1D1A",
    inkSoft: "#7C776C",
    accent: "#9A7B2F",
    good: "#5C6E5E",
    warn: "#B3872E",
    neutral: "#6E6A60"
  },
  aubergine: {
    name: "Aubergine",
    description: "Deep aubergine with rose-clay warmth.",
    ground: "#F9F5F4",
    card: "#FFFFFF",
    border: "#EADFE0",
    ink: "#2E2229",
    inkSoft: "#8C7B84",
    accent: "#6E3A56",
    good: "#5E7A64",
    warn: "#B98A4A",
    neutral: "#8C7B84"
  },
  "forest-linen": {
    name: "Forest & Linen",
    description: "Fir green grounded on undyed linen.",
    ground: "#F7F5EE",
    card: "#FFFFFF",
    border: "#E5E0D1",
    ink: "#22291F",
    inkSoft: "#7E8273",
    accent: "#3D5A40",
    good: "#6B8F5C",
    warn: "#C09A44",
    neutral: "#7E8273"
  },
  "slate-saffron": {
    name: "Slate & Saffron",
    description: "Cool slate blue lit by saffron thread.",
    ground: "#F5F6F5",
    card: "#FFFFFF",
    border: "#E0E2E2",
    ink: "#232A2E",
    inkSoft: "#77828A",
    accent: "#B77F2A",
    good: "#4E6E75",
    warn: "#C79232",
    neutral: "#77828A"
  },
  espresso: {
    name: "Espresso",
    description: "Roast browns, crema, burnt caramel.",
    ground: "#F8F4EE",
    card: "#FFFEFB",
    border: "#E8DFD2",
    ink: "#2A211B",
    inkSoft: "#8B7D6E",
    accent: "#7A4A2B",
    good: "#6C7A54",
    warn: "#B5813A",
    neutral: "#8B7D6E"
  },
  fig: {
    name: "Fig",
    description: "Fig skin, honeyed flesh, dusty leaf.",
    ground: "#F9F6F2",
    card: "#FFFFFF",
    border: "#EAE1DA",
    ink: "#2C2328",
    inkSoft: "#8D8078",
    accent: "#7D4A61",
    good: "#728262",
    warn: "#BE8F45",
    neutral: "#8D8078"
  },
  matcha: {
    name: "Matcha",
    description: "Whisked green tea over stoneware.",
    ground: "#F6F7F1",
    card: "#FFFFFF",
    border: "#E2E4D6",
    ink: "#26291F",
    inkSoft: "#7F836F",
    accent: "#728355",
    good: "#57744E",
    warn: "#B39247",
    neutral: "#7F836F"
  },
  oxblood: {
    name: "Oxblood",
    description: "Oxblood leather and parchment.",
    ground: "#F9F5F1",
    card: "#FFFFFF",
    border: "#EADFD6",
    ink: "#2B211F",
    inkSoft: "#8C7C74",
    accent: "#7C2E2A",
    good: "#5F7560",
    warn: "#B4863E",
    neutral: "#8C7C74"
  },
  "coastal-fog": {
    name: "Coastal Fog",
    description: "Sea-fog grays with driftwood warmth.",
    ground: "#F5F6F6",
    card: "#FFFFFF",
    border: "#E1E3E2",
    ink: "#272B2C",
    inkSoft: "#7F8887",
    accent: "#4F7B83",
    good: "#688B6E",
    warn: "#B58F49",
    neutral: "#7F8887"
  },
  juniper: {
    name: "Juniper",
    description: "Blue-green juniper and pale gin light.",
    ground: "#F5F7F5",
    card: "#FFFFFF",
    border: "#DFE4DF",
    ink: "#20292A",
    inkSoft: "#748381",
    accent: "#3E6B63",
    good: "#5D8262",
    warn: "#BB9040",
    neutral: "#748381"
  },
  sandstone: {
    name: "Sandstone",
    description: "Desert sandstone, shadow, and sky heat.",
    ground: "#F9F6F0",
    card: "#FFFFFF",
    border: "#EAE2D3",
    ink: "#2C2620",
    inkSoft: "#93866F",
    accent: "#B26A3B",
    good: "#7C8156",
    warn: "#C29143",
    neutral: "#93866F"
  },
  "porcelain-teal": {
    name: "Porcelain Teal",
    description: "Glazed porcelain with a teal brushstroke.",
    ground: "#F6F7F7",
    card: "#FFFFFF",
    border: "#E1E5E5",
    ink: "#1F2A2C",
    inkSoft: "#76898B",
    accent: "#2F6F76",
    good: "#5E8468",
    warn: "#B58B3B",
    neutral: "#76898B"
  },
  "midnight-plum": {
    name: "Midnight Plum",
    description: "Plum dusk, silver ink, quiet amber.",
    ground: "#F6F5F7",
    card: "#FFFFFF",
    border: "#E4E1E7",
    ink: "#26222C",
    inkSoft: "#837D8C",
    accent: "#584A75",
    good: "#5F7B68",
    warn: "#B08B41",
    neutral: "#837D8C"
  }
} as const satisfies Record<string, Palette>

export type PaletteKey = keyof typeof PALETTES

export const paletteKeys = Object.keys(PALETTES) as ReadonlyArray<PaletteKey>

/** Dark surfaces: warm near-blacks tinted by the palette's ink. */
export const paletteDark = (palette: Palette) =>
  palette.dark ?? {
    ground: mix(palette.ink, "#000000", 0.55),
    card: mix(palette.ink, "#000000", 0.38),
    border: mix(palette.ink, "#FFFFFF", 0.14)
  }

export const paletteTuples = (palette: Palette) =>
  palette.tuples ?? {
    accent: shades(palette.accent),
    good: shades(palette.good),
    warn: shades(palette.warn),
    neutral: shades(palette.neutral)
  }
