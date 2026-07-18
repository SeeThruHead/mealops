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

// ---------- round 2: 3-column contract ----------

/** July 2026 (Wed = 1st). Days with a planned dinner carry it; week 19–25 is the active plan. */
export const mockMonth = {
  label: "July 2026",
  daysInMonth: 31,
  firstWeekday: 3, // 0 = Sunday; July 1 2026 is a Wednesday
  planned: {
    19: "Roast chicken",
    20: "Chuck braise",
    21: "Salmon & rice",
    22: "Pad krapow",
    23: "Braise rigatoni",
    24: "Beef & broccoli",
    25: "Braise tacos"
  } as Record<number, string>,
  cookedThrough: 17,
  markers: { 19: "butcher", 22: "delivery", 24: "thaw" } as Record<number, string>
}

export interface MockDayDetail {
  readonly label: string
  readonly theme: string
  readonly meals: ReadonlyArray<{
    readonly slot: string
    readonly title: string
    readonly kind: "cook" | "reheat" | "no-cook"
    readonly kcal: number
    readonly protein: number
    readonly minutes?: number
    readonly note?: string
    readonly cooked: boolean
  }>
  readonly tasks: ReadonlyArray<{ readonly title: string; readonly done: boolean; readonly blocked?: boolean }>
  readonly orders: ReadonlyArray<{ readonly vendor: string; readonly what: string }>
}

export const mockDays: Record<number, MockDayDetail> = {
  18: {
    label: "Saturday, July 18",
    theme: "Week starts tomorrow · freezer improv tonight",
    meals: [
      { slot: "Breakfast", title: "Proats", kind: "no-cook", kcal: 420, protein: 42, cooked: true },
      { slot: "Dinner", title: "Freezer burn-down improv", kind: "cook", kcal: 560, protein: 44, minutes: 25, note: "Two patties + frozen veg + rice. Clears freezer space for the week.", cooked: false },
      { slot: "Dessert", title: "Creami: cheesecake", kind: "no-cook", kcal: 240, protein: 28, cooked: false }
    ],
    tasks: [{ title: "Place Voila order for the week (due today)", done: false }],
    orders: []
  },
  22: {
    label: "Wednesday, July 22",
    theme: "Freezer chicken night · Voila arrives",
    meals: [
      { slot: "Breakfast", title: "Proats", kind: "no-cook", kcal: 420, protein: 42, cooked: true },
      { slot: "Dinner", title: "Pad krapow (freezer chicken)", kind: "cook", kcal: 580, protein: 46, minutes: 20, note: "Rice first, wok screaming hot. Chicken thawed yesterday.", cooked: false },
      { slot: "Dessert", title: "Creami: cheesecake", kind: "no-cook", kcal: 240, protein: 28, cooked: false }
    ],
    tasks: [
      { title: "Check in Voila delivery (14 items)", done: false },
      { title: "Thaw: 2 patties freezer → fridge (Friday)", done: false },
      { title: "Spin Creami pint", done: true }
    ],
    orders: [{ vendor: "Voilà", what: "Delivery expected — 14 items" }]
  },
  23: {
    label: "Thursday, July 23",
    theme: "Reheat night — braise does the work",
    meals: [
      { slot: "Breakfast", title: "Proats", kind: "no-cook", kcal: 420, protein: 42, cooked: false },
      { slot: "Dinner", title: "Braise rigatoni", kind: "reheat", kcal: 610, protein: 44, minutes: 15, note: "1 banked braise portion + passata + rigatoni.", cooked: false },
      { slot: "Dessert", title: "Creami: chocolate PB", kind: "no-cook", kcal: 250, protein: 27, cooked: false }
    ],
    tasks: [{ title: "Thaw patties for Friday (if not done Wed)", done: false }],
    orders: []
  }
}

export const mockOrdersTimeline = [
  { when: "Today", vendor: "Voilà", status: "arriving", detail: "14 items · groceries for back half" },
  { when: "Fri 24", vendor: "Butcher", status: "walk", detail: "Next week's chuck + whole chicken" },
  { when: "Sun 26", vendor: "Voilà", status: "order by", detail: "Week 2 staples — order Friday" }
]

export const mockRecipeIndex = [
  { name: "Pad krapow", meta: "20 min · 580 kcal", when: "Tonight" },
  { name: "Braise rigatoni", meta: "15 min · 610 kcal", when: "Thu" },
  { name: "Beef & broccoli", meta: "25 min · 560 kcal", when: "Fri" },
  { name: "Braise tacos", meta: "15 min · 590 kcal", when: "Sat" }
]

export const mockConfig = {
  targets: { kcal: 1800, protein: 140 },
  household: [
    { k: "Voilà lead", v: "2 days" },
    { k: "Butcher", v: "walk-up" },
    { k: "Fishmonger", v: "walk-up" }
  ],
  guidance: "Heart health first. Freezer burn-down. One braise, stretched."
}

/** Inline-expandable recipe bodies for the round-3 action pane. */
export const mockRecipeBodies: Record<string, {
  readonly ingredients: ReadonlyArray<readonly [string, string]>
  readonly steps: ReadonlyArray<string>
}> = {
  "Pad krapow (freezer chicken)": {
    ingredients: [
      ["300 g", "chicken breast, rough-chopped"],
      ["3", "bird's eye chilies, smashed"],
      ["4 cloves", "garlic, smashed"],
      ["1 tbsp", "oyster sauce"],
      ["1 tbsp", "soy sauce"],
      ["1 tsp", "dark soy"],
      ["1 cup", "Thai basil"],
      ["180 g", "jasmine rice, cooked"]
    ],
    steps: [
      "Rice first — it holds. Wok on max until smoking.",
      "Garlic and chilies 20 seconds; do not walk away.",
      "Chicken hard-seared, broken up, 2–3 minutes.",
      "Sauces in, one minute to glaze.",
      "Heat off, basil folded through. Over rice."
    ]
  },
  "Braise rigatoni": {
    ingredients: [
      ["1 portion", "banked chuck braise"],
      ["120 g", "rigatoni"],
      ["200 ml", "tomato passata"],
      ["", "parm, black pepper"]
    ],
    steps: [
      "Rigatoni into salted boiling water.",
      "Braise portion + passata in a wide pan, loosened with pasta water.",
      "Pasta into sauce for the last minute. Parm off heat."
    ]
  },
  "Proats": {
    ingredients: [
      ["60 g", "rolled oats"],
      ["1 scoop", "whey"],
      ["150 g", "Greek yogurt 0%"],
      ["80 g", "frozen berries"]
    ],
    steps: ["Everything in a jar the night before. Eat cold."]
  },
  "Creami: cheesecake": {
    ingredients: [
      ["1 pint", "frozen base (milk + whey + pudding mix)"]
    ],
    steps: ["Spin on lite ice cream. Respin with a splash of milk if crumbly."]
  },
  "Creami: chocolate PB": {
    ingredients: [
      ["1 pint", "frozen base (milk + choc whey + PB2)"]
    ],
    steps: ["Spin on lite ice cream."]
  }
}

/** Round-3 strip: a real day-at-a-glance per day of the active week. */
export interface StripDay {
  readonly num: number
  readonly label: string
  readonly meals: ReadonlyArray<{ readonly slot: string; readonly title: string; readonly kind: "cook" | "reheat" | "no-cook" }>
  readonly kcal: number
  readonly taskCount: number
  readonly marker?: string
  readonly cooked: boolean
}

export const mockStripDays: ReadonlyArray<StripDay> = [
  {
    num: 16, label: "Thu 16", kcal: 1740, taskCount: 0, cooked: true,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "D", title: "Freezer patties + veg", kind: "cook" }
    ]
  },
  {
    num: 17, label: "Fri 17", kcal: 1780, taskCount: 0, cooked: true,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "D", title: "Takeout (off plan)", kind: "no-cook" }
    ]
  },
  {
    num: 18, label: "Sat 18", kcal: 1750, taskCount: 1, marker: "Voila order due", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "D", title: "Freezer burn-down improv", kind: "cook" },
      { slot: "Ds", title: "Creami: cheesecake", kind: "no-cook" }
    ]
  },
  {
    num: 19, label: "Sun 19", kcal: 1790, taskCount: 2, marker: "Butcher chicken", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "D", title: "Sunday roast chicken", kind: "cook" },
      { slot: "Ds", title: "Creami: choc PB", kind: "no-cook" }
    ]
  },
  {
    num: 20, label: "Mon 20", kcal: 1810, taskCount: 2, marker: "Stock → braise", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Chicken wrap", kind: "no-cook" },
      { slot: "D", title: "Chuck braise ×4", kind: "cook" },
      { slot: "Ds", title: "Creami: cheesecake", kind: "no-cook" }
    ]
  },
  {
    num: 21, label: "Tue 21", kcal: 1770, taskCount: 2, marker: "Fish walk", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Chicken wrap", kind: "no-cook" },
      { slot: "D", title: "Salmon, rice, greens", kind: "cook" },
      { slot: "Ds", title: "Creami: choc PB", kind: "no-cook" }
    ]
  },
  {
    num: 22, label: "Wed 22", kcal: 1800, taskCount: 3, marker: "Voila arrives", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Chicken wrap", kind: "no-cook" },
      { slot: "D", title: "Pad krapow", kind: "cook" },
      { slot: "Ds", title: "Creami: cheesecake", kind: "no-cook" }
    ]
  },
  {
    num: 23, label: "Thu 23", kcal: 1820, taskCount: 1, cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Braise tacos", kind: "reheat" },
      { slot: "D", title: "Braise rigatoni", kind: "reheat" },
      { slot: "Ds", title: "Creami: choc PB", kind: "no-cook" }
    ]
  },
  {
    num: 24, label: "Fri 24", kcal: 1840, taskCount: 1, marker: "Thaw patties Thu", cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Chicken wrap", kind: "no-cook" },
      { slot: "D", title: "Beef & broccoli", kind: "cook" },
      { slot: "Ds", title: "Creami: cheesecake", kind: "no-cook" }
    ]
  },
  {
    num: 25, label: "Sat 25", kcal: 1760, taskCount: 0, cooked: false,
    meals: [
      { slot: "B", title: "Proats", kind: "no-cook" },
      { slot: "L", title: "Braise rigatoni", kind: "reheat" },
      { slot: "D", title: "Braise tacos", kind: "reheat" },
      { slot: "Ds", title: "Creami: choc PB", kind: "no-cook" }
    ]
  }
]
