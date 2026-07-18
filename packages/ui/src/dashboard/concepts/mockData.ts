/** Shared realistic data for the dashboard layout concepts (seeded week, Wed Jul 22). */

export const mockToday = {
  dateLabel: "Wednesday, July 22",
  kicker: "WEEK 1 · FREEZER BURN-DOWN, BRAISE BACKBONE",
  tonight: {
    title: "Pad krapow (freezer chicken)",
    kcal: 580,
    protein: 46,
    minutes: 20,
    note: "Chicken thawed yesterday · rice first, wok screaming hot"
  },
  dessert: "Creami: cheesecake",
  actions: [
    { id: "a1", label: "Thaw: move 2 patties freezer → fridge (for Friday)", kind: "prep", done: false },
    { id: "a2", label: "Voila delivery expected today — check in items", kind: "delivery", done: false },
    { id: "a3", label: "Spin Creami pint", kind: "prep", done: true }
  ]
}

export const mockPantryStatus = {
  lowNow: [
    { name: "Soy sauce", detail: "350 ml · 70% of par" },
    { name: "Rolled oats", detail: "400 g · runs out Sat" }
  ],
  lowDuringWeek: [{ name: "Jasmine rice", detail: "2.1 kg → 1.7 kg by Sunday" }],
  lowAfterWeek: [
    { name: "Protein powder", detail: "500 g → ~220 g" },
    { name: "Eggs", detail: "9 → 2" }
  ],
  eatMeDown: [
    { name: "Chicken breasts", detail: "3 left · krapow tonight" },
    { name: "Burger patties", detail: "8 → 6 after Friday" }
  ]
}

export const mockUpcoming = [
  { day: "Thu", meal: "Braise rigatoni", kind: "reheat" },
  { day: "Fri", meal: "Beef & broccoli (patty beef)", kind: "cook" },
  { day: "Sat", meal: "Braise tacos", kind: "reheat" }
]

export const mockOrders = [
  { vendor: "Voilà", status: "arriving today", items: 14, tone: "delivery" as const },
  { vendor: "Fishmonger", status: "walk Tue (done)", items: 1, tone: "done" as const }
]

export const mockMacroPlan = {
  target: 1800,
  days: [
    { d: "S", kcal: 1790 },
    { d: "M", kcal: 1810 },
    { d: "T", kcal: 1770 },
    { d: "W", kcal: 1800 },
    { d: "T", kcal: 1820 },
    { d: "F", kcal: 1840 },
    { d: "S", kcal: 1760 }
  ]
}

export const mockWeekStrip = [
  { day: "Sun 19", meals: ["Roast chicken", "Creami"], marker: "🔪 butcher", cooked: true },
  { day: "Mon 20", meals: ["Chuck braise ×4"], marker: "stock → braise", cooked: true },
  { day: "Tue 21", meals: ["Salmon, rice, greens"], marker: "🐟 fish walk", cooked: true },
  { day: "Wed 22", meals: ["Pad krapow"], marker: "📦 Voila arrives", cooked: false },
  { day: "Thu 23", meals: ["Braise rigatoni"], marker: "", cooked: false },
  { day: "Fri 24", meals: ["Beef & broccoli"], marker: "thaw patties Thu", cooked: false },
  { day: "Sat 25", meals: ["Braise tacos"], marker: "", cooked: false }
]

/** DIRECTION.md palette, applied loosely for concept purposes. */
export const palette = {
  ground: "#FAF6F0",
  card: "#FFFFFF",
  border: "#EAE2D8",
  ink: "#2B2622",
  inkSoft: "#8A7F73",
  accent: "#C4532D",
  sage: "#5F7F5C",
  amber: "#C08A2D",
  serif: "Georgia, 'Times New Roman', serif"
}
