const PALETTES: ReadonlyArray<readonly [string, string, string]> = [
  ["#E8B08A", "#C4532D", "#7A2E14"],
  ["#DCE5DA", "#5F7F5C", "#3B4F38"],
  ["#F0E1C2", "#C08A2D", "#78571C"],
  ["#E9D6C7", "#B3A089", "#544D47"],
  ["#F4DCD0", "#D68965", "#963F22"]
]

const hex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")

const channel = (color: string, i: number): number => parseInt(color.slice(i, i + 2), 16)

const deepen = (color: string, t = 0.45): string =>
  `#${hex(channel(color, 1) * (1 - t))}${hex(channel(color, 3) * (1 - t))}${hex(channel(color, 5) * (1 - t))}`

const stop = (color: string) => `light-dark(${color}, ${deepen(color)})`

export const heroGradient = (name: string): string => {
  const hash = Array.from({ length: name.length }, (_, i) => name.charCodeAt(i)).reduce((acc, code) => (acc * 31 + code) | 0, 0)
  const [a, b, c] = PALETTES[Math.abs(hash) % PALETTES.length] ?? ["#E9D6C7", "#B3A089", "#544D47"]
  const angle = 100 + (Math.abs(hash >> 4) % 60)
  return `linear-gradient(${angle}deg, ${stop(a)} 0%, ${stop(b)} 55%, ${stop(c)} 100%)`
}
