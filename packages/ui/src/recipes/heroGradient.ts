/**
 * Deterministic warm food-toned gradient per recipe name — the image slot
 * until real photography exists. Same name always renders the same hero.
 * Each stop is a light-dark() pair so heroes stay rich on dark surfaces
 * instead of washing out as pastel slabs.
 */
const PALETTES: ReadonlyArray<readonly [string, string, string]> = [
  ["#E8B08A", "#C4532D", "#7A2E14"], // seared / braise
  ["#DCE5DA", "#5F7F5C", "#3B4F38"], // herbs / greens
  ["#F0E1C2", "#C08A2D", "#78571C"], // golden / fried
  ["#E9D6C7", "#B3A089", "#544D47"], // grain / bread
  ["#F4DCD0", "#D68965", "#963F22"] // tomato / chili
]

const hex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")

/** Deep variant of a stop: pulled well toward black, keeping the hue. */
const deepen = (color: string, t = 0.45): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  return `#${hex(r * (1 - t))}${hex(g * (1 - t))}${hex(b * (1 - t))}`
}

const stop = (color: string) => `light-dark(${color}, ${deepen(color)})`

export const heroGradient = (name: string): string => {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  const [a, b, c] = PALETTES[Math.abs(hash) % PALETTES.length]
  const angle = 100 + (Math.abs(hash >> 4) % 60)
  return `linear-gradient(${angle}deg, ${stop(a)} 0%, ${stop(b)} 55%, ${stop(c)} 100%)`
}
