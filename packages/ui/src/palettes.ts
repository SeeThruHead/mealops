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
    ground: "#F1EFDD",
    card: "#FBFAF2",
    border: "#D8D5B8",
    ink: "#2A2B1C",
    inkSoft: "#7E8060",
    accent: "#5F6B1F",
    good: "#3F6E4F",
    warn: "#B08420",
    neutral: "#84856F"
  },
  "ink-brass": {
    name: "Ink & Brass",
    description: "Near-black ink, aged brass, gallery white.",
    ground: "#EFEDE6",
    card: "#FBFAF7",
    border: "#D4D0C4",
    ink: "#171613",
    inkSoft: "#6E695C",
    accent: "#A67C1B",
    good: "#4E6650",
    warn: "#C29018",
    neutral: "#5E5A4F"
  },
  aubergine: {
    name: "Aubergine",
    description: "Deep aubergine with rose-clay warmth.",
    ground: "#F4EAEF",
    card: "#FCF7FA",
    border: "#DEC9D4",
    ink: "#301A27",
    inkSoft: "#8A6E7C",
    accent: "#7A2E5B",
    good: "#4E7A5C",
    warn: "#B9822E",
    neutral: "#8A6E7C"
  },
  "forest-linen": {
    name: "Forest & Linen",
    description: "Fir green grounded on undyed linen.",
    ground: "#EFEBDB",
    card: "#FAF8EF",
    border: "#D6D0B9",
    ink: "#1E2A1D",
    inkSoft: "#6F7A64",
    accent: "#2E5233",
    good: "#5E8A4C",
    warn: "#C0942C",
    neutral: "#7E8273"
  },
  "slate-saffron": {
    name: "Slate & Saffron",
    description: "Cool slate blue lit by saffron thread.",
    ground: "#EAEEF1",
    card: "#F8FAFB",
    border: "#C9D3DA",
    ink: "#1C262C",
    inkSoft: "#64757F",
    accent: "#D28A17",
    good: "#3F6270",
    warn: "#C79232",
    neutral: "#64757F"
  },
  espresso: {
    name: "Espresso",
    description: "Roast browns, crema, burnt caramel.",
    ground: "#F1E7DA",
    card: "#FBF5EC",
    border: "#DBC9B3",
    ink: "#241812",
    inkSoft: "#84705E",
    accent: "#6B3A16",
    good: "#66743E",
    warn: "#B5762A",
    neutral: "#84705E"
  },
  fig: {
    name: "Fig",
    description: "Fig skin, honeyed flesh, dusty leaf.",
    ground: "#F5EBE6",
    card: "#FCF6F2",
    border: "#E0C9C0",
    ink: "#2E1A24",
    inkSoft: "#8A7370",
    accent: "#8C3B5E",
    good: "#5F7A48",
    warn: "#C08A2E",
    neutral: "#8A7370"
  },
  matcha: {
    name: "Matcha",
    description: "Whisked green tea over stoneware.",
    ground: "#ECF0DB",
    card: "#F9FBEF",
    border: "#CFD6B2",
    ink: "#222717",
    inkSoft: "#75805C",
    accent: "#6D8532",
    good: "#3F6B3E",
    warn: "#B3922F",
    neutral: "#75805C"
  },
  oxblood: {
    name: "Oxblood",
    description: "Oxblood leather and parchment.",
    ground: "#F3ECE0",
    card: "#FBF6EC",
    border: "#DECDB6",
    ink: "#26130F",
    inkSoft: "#84685C",
    accent: "#6E1F1B",
    good: "#4E6E50",
    warn: "#B4772A",
    neutral: "#84685C"
  },
  "coastal-fog": {
    name: "Coastal Fog",
    description: "Sea-fog grays with driftwood warmth.",
    ground: "#EAEFEF",
    card: "#F8FBFB",
    border: "#C8D5D5",
    ink: "#1D2829",
    inkSoft: "#68797A",
    accent: "#3F7580",
    good: "#567F5C",
    warn: "#B58B34",
    neutral: "#68797A"
  },
  juniper: {
    name: "Juniper",
    description: "Blue-green juniper and pale gin light.",
    ground: "#E7EFEA",
    card: "#F6FBF8",
    border: "#C2D5CB",
    ink: "#152522",
    inkSoft: "#5F7770",
    accent: "#1F5D52",
    good: "#4C7A4E",
    warn: "#BB8B2C",
    neutral: "#5F7770"
  },
  sandstone: {
    name: "Sandstone",
    description: "Desert sandstone, shadow, and sky heat.",
    ground: "#F4EAD6",
    card: "#FCF5E7",
    border: "#DFCBA4",
    ink: "#2A1F12",
    inkSoft: "#8E7C58",
    accent: "#C25E1F",
    good: "#71773C",
    warn: "#C28E24",
    neutral: "#8E7C58"
  },
  "porcelain-teal": {
    name: "Porcelain Teal",
    description: "Glazed porcelain with a teal brushstroke.",
    ground: "#EAF2F2",
    card: "#F8FCFC",
    border: "#C5DADA",
    ink: "#132527",
    inkSoft: "#5D7A7D",
    accent: "#16636C",
    good: "#4A7E58",
    warn: "#B58730",
    neutral: "#5D7A7D"
  },
  "midnight-plum": {
    name: "Midnight Plum",
    description: "Plum dusk, silver ink, quiet amber.",
    ground: "#EEEAF4",
    card: "#FAF8FD",
    border: "#D3CBE0",
    ink: "#221B2E",
    inkSoft: "#786F8A",
    accent: "#533B80",
    good: "#4E7460",
    warn: "#B0862C",
    neutral: "#786F8A"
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
