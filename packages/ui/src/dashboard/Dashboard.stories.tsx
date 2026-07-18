import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"
import { Dashboard, type DashDayVM, type DashboardProps } from "./Dashboard.tsx"

const krapow: DashDayVM["meals"][number] = {
  id: "m-krapow",
  slot: "Dinner",
  kind: "cook",
  title: "Pad krapow",
  kcal: 580,
  proteinG: 46,
  minutes: 20,
  summary: "Rice first, wok screaming hot.",
  cooked: false,
  recipe: {
    ingredients: [
      { quantity: "300 g", name: "chicken breast" },
      { quantity: "1 cup", name: "Thai basil" }
    ],
    steps: ["Wok on max until smoking.", "Chicken hard-seared, sauces in, basil off heat."]
  }
}

const days: ReadonlyArray<DashDayVM> = [
  {
    date: "2026-07-18",
    heading: "Saturday, July 18",
    theme: "Week starts tomorrow",
    meals: [
      { id: "m-proats", slot: "Breakfast", kind: "no-cook", title: "Proats", kcal: 420, proteinG: 42, cooked: true },
      { ...krapow, id: "m-improv", title: "Freezer burn-down improv", recipe: undefined }
    ],
    tasks: [{ id: "t-order", title: "Place Voila order", done: false }]
  },
  {
    date: "2026-07-22",
    heading: "Wednesday, July 22",
    theme: "Freezer chicken night",
    meals: [krapow],
    tasks: [
      { id: "t-thaw", title: "Thaw patties", done: false },
      { id: "t-stock", title: "Carcass stock", done: false, blockedBy: "Butcher the chicken" }
    ]
  }
]

const baseProps: DashboardProps = {
  today: "2026-07-18",
  weekLabel: "WEEK 1",
  ops: {
    forecast: [
      { ingredientId: "i-soy", name: "Soy sauce", tier: "low-now", available: "350 ml", projected: "80 ml" },
      { ingredientId: "i-rice", name: "Jasmine rice", tier: "low-after-week", available: "2.1 kg", projected: "800 g" }
    ],
    eatMeDown: [{ name: "Chicken breasts", detail: "6 in freezer" }],
    targets: { kcal: 1800, proteinG: 140 },
    weekBars: [0.99, 1.0, 0.98, 1.0, 1.01, 1.02, 0.97],
    vendors: [{ name: "Voilà", lead: "2 days" }, { name: "Butcher", lead: "walk-up" }],
    guidance: "Heart health first."
  },
  days,
  month: {
    label: "July 2026",
    firstWeekday: 3,
    daysInMonth: 31,
    dateOf: (d) => `2026-07-${String(d).padStart(2, "0")}`,
    flags: {
      "2026-07-18": { planned: true },
      "2026-07-22": { planned: true, marker: true }
    }
  },
  strip: [
    {
      date: "2026-07-17",
      label: "Fri 17",
      meals: [{ slot: "D", title: "Takeout", kind: "no-cook" }],
      taskCount: 0,
      allCooked: true
    },
    {
      date: "2026-07-18",
      label: "Sat 18",
      meals: [
        { slot: "B", title: "Proats", kind: "no-cook" },
        { slot: "D", title: "Freezer burn-down improv", kind: "cook" }
      ],
      kcal: 1750,
      taskCount: 1,
      marker: "Voila order due",
      allCooked: false
    },
    {
      date: "2026-07-22",
      label: "Wed 22",
      meals: [{ slot: "D", title: "Pad krapow", kind: "cook" }],
      kcal: 1800,
      taskCount: 2,
      allCooked: false
    },
    { date: "2026-07-26", label: "Sun 26", meals: [], taskCount: 0, allCooked: false, unplanned: true }
  ],
  orders: [
    { id: "o1", when: "Today", vendor: "Voilà", status: "order by", detail: "Week 1 groceries", urgent: true }
  ],
  recipesIndex: [{ name: "Pad krapow", meta: "20 min · 580 kcal", when: "Wed" }]
}

const meta = {
  title: "Dashboard/Dashboard",
  component: Dashboard,
  parameters: { layout: "fullscreen" }
} satisfies Meta<typeof Dashboard>

export default meta
type Story = StoryObj<typeof meta>

export const Landing: Story = {
  args: { ...baseProps, onCookMeal: fn(), onToggleTask: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Saturday, July 18")).toBeInTheDocument()
    await expect(canvas.getByText("LOW NOW")).toBeInTheDocument()
    await expect(canvas.getByText("July 2026")).toBeInTheDocument()
    await expect(canvas.getByText(/Sat 18 · today/i)).toBeInTheDocument()
    // no past days by default
    await expect(canvas.queryByRole("button", { name: "Strip: Fri 17" })).not.toBeInTheDocument()
  }
}

export const CalendarDrivesTheDay: Story = {
  args: { ...baseProps, onCookMeal: fn(), onToggleTask: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    // inline recipe expansion
    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pad krapow" }))
    await waitFor(() => expect(canvas.getByText(/Wok on max until smoking/)).toBeVisible())
    // blocked task renders and cannot be toggled
    await expect(canvas.getByText("blocked")).toBeInTheDocument()
    // cook fires the MealCooked event
    await userEvent.click(canvas.getByRole("checkbox", { name: "Cook: Pad krapow" }))
    await expect(args.onCookMeal).toHaveBeenCalledWith("m-krapow")
  }
}

export const CookingMode: Story = {
  args: { ...baseProps, onCookMeal: fn() },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await userEvent.click(canvas.getByRole("button", { name: "Cooking mode" }))
    await expect(canvas.queryByText("PANTRY")).not.toBeInTheDocument()
    // the recipe is already open — no clicks needed at the stove
    await waitFor(() => expect(canvas.getByText(/Wok on max until smoking/)).toBeVisible())
    await userEvent.click(canvas.getByRole("button", { name: "Exit cooking mode" }))
    await expect(canvas.getByText("PANTRY")).toBeInTheDocument()
  }
}

export const StripNavigatesAndRevealsPast: Story = {
  args: { ...baseProps, onCookMeal: fn() },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Strip: Wed 22" }))
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    await expect(canvas.getByText("Not planned yet")).toBeInTheDocument()
    await userEvent.hover(canvas.getByRole("button", { name: "Strip: Sat 18" }))
    await userEvent.click(canvas.getByRole("button", { name: "Show past days" }))
    await expect(canvas.getByRole("button", { name: "Strip: Fri 17" })).toBeInTheDocument()
    await userEvent.hover(canvas.getByRole("button", { name: "Strip: Fri 17" }))
    await userEvent.click(canvas.getByRole("button", { name: "Hide past days" }))
    await expect(canvas.queryByRole("button", { name: "Strip: Fri 17" })).not.toBeInTheDocument()
  }
}
