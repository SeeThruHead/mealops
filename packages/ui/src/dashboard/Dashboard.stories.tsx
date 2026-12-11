import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, screen, userEvent, waitFor } from "storybook/test"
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
    makes: [],
    tasks: [{ id: "t-order", title: "Place Voila order", done: false }]
  },
  {
    date: "2026-07-22",
    heading: "Wednesday, July 22",
    theme: "Freezer chicken night",
    meals: [krapow],
    makes: [
      {
        id: "mk-pickles",
        title: "Pickled red onions",
        batches: 1,
        done: false,
        recipe: {
          ingredients: [
            { quantity: "2×", name: "red onions" },
            { quantity: "250 ml", name: "rice vinegar" }
          ],
          steps: ["Slice thin.", "Hot brine over, jar, fridge."]
        }
      }
    ],
    tasks: [
      { id: "t-thaw", title: "Thaw patties", details: "From the freezer bag — 30 min on the counter.", done: false },
      { id: "t-stock", title: "Carcass stock", done: false }
    ]
  }
]

const baseProps: DashboardProps = {
  today: "2026-07-18",
  weekLabel: "WEEK 1",
  ops: {
    forecast: [
      { ingredientId: "i-soy", name: "Soy sauce", tier: "low-now", available: "350 ml", projected: "80 ml" },
      { ingredientId: "i-salmon", name: "Salmon fillets", tier: "low-now", available: "0 g", projected: "0 g", needed: "200 g" },
      { ingredientId: "i-oats", name: "Rolled oats", tier: "low-now", available: "400 g", projected: "0 g" },
      { ingredientId: "i-eggs", name: "Eggs", tier: "low-now", available: "2×", projected: "0×" },
      { ingredientId: "i-milk", name: "Milk 1%", tier: "low-now", available: "500 ml", projected: "0 ml" },
      { ingredientId: "i-yog", name: "Greek yogurt", tier: "low-now", available: "150 g", projected: "0 g" },
      { ingredientId: "i-passata", name: "Tomato passata", tier: "low-now", available: "100 ml", projected: "0 ml" },
      { ingredientId: "i-rice", name: "Jasmine rice", tier: "low-after-week", available: "2.1 kg", projected: "800 g" }
    ],
    onHand: [{ name: "Chicken breasts", detail: "6 in freezer" }],
    targets: { kcal: 1800, proteinG: 140 },
    weekBars: [
      { day: "Su", kcal: 1790 },
      { day: "Mo", kcal: 1810 },
      { day: "Tu", kcal: 1770 },
      { day: "We", kcal: 1800 },
      { day: "Th", kcal: 1930 },
      { day: "Fr", kcal: 1840 },
      { day: "Sa", kcal: 1760 }
    ],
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
    {
      id: "o1",
      when: "Today",
      vendor: "Voilà",
      status: "order by",
      detail: "7 items",
      items: [
        { name: "Garlic", quantity: "2×" },
        { name: "Frozen mixed vegetables", quantity: "1×" },
        { name: "Sugar-free pudding mix", quantity: "3×" },
        { name: "Eggs", quantity: "12×" },
        { name: "Milk 1%", quantity: "750 ml" },
        { name: "Greek yogurt 0%", quantity: "300 g" },
        { name: "Natrel Plus vanilla", quantity: "600 ml" }
      ],
      urgent: true
    }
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

    await expect(canvas.getByText("need 200 g")).toBeInTheDocument()

    await expect(canvas.getByText("+2 more in Pantry")).toBeInTheDocument()
    await expect(canvas.queryByText("Tomato passata")).not.toBeInTheDocument()
    await expect(canvas.getByText("July 2026")).toBeInTheDocument()
    await expect(canvas.getByText("Garlic")).toBeInTheDocument()
    await expect(canvas.getByText("Sugar-free pudding mix")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Strip: Sat 18" })).toBeInTheDocument()

    await expect(canvas.queryByRole("button", { name: "Strip: Fri 17" })).not.toBeInTheDocument()

    await expect(canvas.getByText(/planned avg 1814 kcal · target 1800/)).toBeInTheDocument()

    await expect(canvas.getByText("ON THE MENU")).toBeInTheDocument()
    await expect(canvas.getByText(/Proats · 420 kcal/)).toBeInTheDocument()
    await expect(canvas.queryByRole("checkbox", { name: "Cook: Proats" })).not.toBeInTheDocument()
  }
}

export const OrderListExpands: Story = {
  args: { ...baseProps },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Natrel Plus vanilla")).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Show all items: Voilà" }))
    await expect(canvas.getByText("Natrel Plus vanilla")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Show fewer items: Voilà" }))
    await expect(canvas.queryByText("Natrel Plus vanilla")).not.toBeInTheDocument()
  }
}

export const MakeItemInTimeline: Story = {
  args: { ...baseProps, onMakeItem: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await expect(canvas.getByText("MAKE")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pickled red onions" }))
    await waitFor(() => expect(canvas.getByText(/Hot brine over, jar, fridge./)).toBeVisible())
    await userEvent.click(canvas.getByRole("checkbox", { name: "Make: Pickled red onions" }))
    await expect(args.onMakeItem).toHaveBeenCalledWith("mk-pickles")
    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pickled red onions" }))
    await waitFor(() => expect(canvas.getByText(/Hot brine over, jar, fridge./)).not.toBeVisible())
  }
}

export const TaskNotesExpand: Story = {
  args: { ...baseProps, onToggleTask: fn() },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await expect(canvas.queryByText("From the freezer bag — 30 min on the counter.")).not.toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Toggle notes: Thaw patties" }))
    await waitFor(() =>
      expect(canvas.getByText("From the freezer bag — 30 min on the counter.")).toBeVisible()
    )
    await userEvent.click(canvas.getByRole("button", { name: "Toggle notes: Thaw patties" }))
    await waitFor(() =>
      expect(canvas.getByText("From the freezer bag — 30 min on the counter.")).not.toBeVisible()
    )
  }
}

export const CalendarDrivesTheDay: Story = {
  args: { ...baseProps, onCookMeal: fn(), onToggleTask: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()

    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pad krapow" }))
    await waitFor(() => expect(canvas.getByText(/Wok on max until smoking/)).toBeVisible())

    await expect(canvasElement.querySelector('[data-recipe-layout="stacked"]')).toBeTruthy()

    await expect(canvas.getByRole("checkbox", { name: "Done: Thaw patties" })).toBeInTheDocument()

    await userEvent.click(canvas.getByRole("checkbox", { name: "Cook: Pad krapow" }))
    await expect(args.onCookMeal).toHaveBeenCalledWith("m-krapow")
  }
}

export const RemoveMealFromDay: Story = {
  args: { ...baseProps, onCookMeal: fn(), onRemoveMeal: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await userEvent.click(canvas.getByRole("button", { name: "Remove: Pad krapow" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove from plan" }))
    await expect(args.onRemoveMeal).toHaveBeenCalledWith("m-krapow")
    await waitFor(() =>
      expect(screen.queryByRole("menuitem", { name: "Remove from plan" })).not.toBeInTheDocument()
    )
  }
}

export const CookingMode: Story = {
  args: { ...baseProps, onCookMeal: fn() },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-22" }))
    await userEvent.click(canvas.getByRole("button", { name: "Cooking mode" }))
    await expect(canvas.queryByText("PANTRY")).not.toBeInTheDocument()

    await waitFor(() => expect(canvas.getByText(/Wok on max until smoking/)).toBeVisible())

    await expect(canvasElement.querySelector('[data-recipe-layout="columns"]')).toBeTruthy()
    await userEvent.click(canvas.getByRole("button", { name: "Exit cooking mode" }))
    await expect(canvas.getByText("PANTRY")).toBeInTheDocument()
  }
}

export const UnplannedDayOffersNextPlanned: Story = {
  args: { ...baseProps },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View 2026-07-20" }))
    await expect(canvas.getByText("Nothing planned for this day.")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: /Next planned: Wednesday, July 22/ }))
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    await expect(canvas.getByRole("checkbox", { name: "Cook: Pad krapow" })).toBeInTheDocument()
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
