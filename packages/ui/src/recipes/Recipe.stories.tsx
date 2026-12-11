import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { RecipeCard } from "./RecipeCard.tsx"
import { RecipeDetail } from "./RecipeDetail.tsx"

const cardMeta = {
  title: "Recipes/RecipeCard",
  component: RecipeCard,
  args: {
    name: "20-hour sous vide chuck",
    summary: "Chuck steak, 57°C for 20 hours, hard sear. Ribeye texture at braise prices.",
    servings: 4,
    totalMinutes: 45,
    macrosPerServing: { kcal: 520, proteinG: 46 },
    tags: ["sous-vide", "beef"]
  }
} satisfies Meta<typeof RecipeCard>

export default cardMeta

type CardStory = StoryObj<typeof cardMeta>

export const Card: CardStory = {
  args: { onOpen: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open recipe: 20-hour sous vide chuck" }))
    await expect(args.onOpen).toHaveBeenCalledOnce()
  }
}

export const CardStatic: CardStory = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/520 kcal · 46g protein/)).toBeInTheDocument()
    await expect(canvas.getByText("45 min")).toBeInTheDocument()
  }
}

export const Detail: StoryObj = {
  render: () => (
    <RecipeDetail
      name="Pad krapow gai"
      summary="Thai basil chicken, wok, 15 minutes."
      servings={2}
      totalMinutes={15}
      macrosPerServing={{ kcal: 560, proteinG: 44, carbsG: 52, fatG: 16 }}
      tags={["wok", "thai"]}
      ingredients={[
        { name: "ground chicken", quantity: "400 g", inStock: true },
        { name: "jasmine rice", quantity: "150 g", note: "dry weight", inStock: true },
        { name: "holy basil", quantity: "1 bunch", inStock: false },
        { name: "fish sauce", quantity: "1 tbsp", inStock: true }
      ]}
      steps={[
        "Rinse and cook the rice.",
        "Smash garlic and chilies in a mortar.",
        "Wok on high: fry garlic-chili paste 30s, add chicken, break it up.",
        "Season: fish sauce, dark soy, splash of stock.",
        "Kill the heat, fold in basil. Fried egg on top."
      ]}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("need")).toBeInTheDocument()
    await expect(canvas.getAllByText("in stock")).toHaveLength(3)
    await expect(canvas.getByText(/560 kcal · 44g protein · 52g carbs · 16g fat/)).toBeInTheDocument()
  }
}

function KitchenModeHarness() {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set())

  return (
    <RecipeDetail
      name="Braise day"
      servings={4}
      ingredients={[{ name: "chuck roast", quantity: "1.2 kg", inStock: true }]}
      steps={["Sear the chuck hard on all sides.", "Deglaze, aromatics in, low oven 3h."]}
      completedSteps={done}
      onToggleStep={(i) =>
        setDone((prev) => {
          const next = new Set(prev)

          if (next.has(i)) {
            next.delete(i)
          } else {
            next.add(i)
          }

          return next
        })
      }
    />
  )
}

export const KitchenMode: StoryObj = {
  render: () => <KitchenModeHarness />,
  play: async ({ canvas }) => {
    const step = canvas.getByRole("checkbox", { name: /Sear the chuck/ })
    await userEvent.click(step)
    await expect(step).toBeChecked()
  }
}
