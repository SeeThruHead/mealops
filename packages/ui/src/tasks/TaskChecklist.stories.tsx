import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import { KitchenSchedule, type KitchenTask } from "./TaskChecklist.tsx"

const sundayTasks: ReadonlyArray<KitchenTask> = [
  { id: "1", title: "Butcher the whole chicken", kind: "prep", details: "Breasts + thighs bagged, carcass to the stock pot", done: false },
  { id: "2", title: "Roast chicken for dinner", kind: "cook", done: false, blockedBy: "Butcher the whole chicken" },
  { id: "3", title: "Place Voila order", kind: "order", details: "Arrives Thursday — rice, yogurt, soy sauce", done: false },
  { id: "4", title: "Move salmon to fridge", kind: "reminder", done: true }
]

function Harness() {
  const [tasks, setTasks] = useState(sundayTasks)
  return (
    <KitchenSchedule
      dayLabel="Sunday Jul 20"
      tasks={tasks}
      onToggle={(id) =>
        setTasks((prev) => {
          const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
          // container behavior: unblock tasks whose upstream is now done
          return next.map((t) =>
            t.blockedBy && next.find((u) => u.title === t.blockedBy)?.done
              ? { ...t, blockedBy: undefined }
              : t
          )
        })
      }
    />
  )
}

const meta = {
  title: "Tasks/KitchenSchedule",
  component: Harness
} satisfies Meta<typeof Harness>

export default meta
type Story = StoryObj<typeof meta>

export const SundayReset: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1/4 done")).toBeInTheDocument()
    // roast is blocked until butchering is done
    const roast = canvas.getByRole("checkbox", { name: /Roast chicken/ })
    await expect(roast).toBeDisabled()
    await expect(canvas.getByText("blocked")).toBeInTheDocument()
    // complete the upstream prep
    await userEvent.click(canvas.getByRole("checkbox", { name: /Butcher the whole chicken/ }))
    await expect(canvas.getByText("2/4 done")).toBeInTheDocument()
    // prep chain: roast unblocks once butchering is done
    await expect(canvas.getByRole("checkbox", { name: /Roast chicken/ })).toBeEnabled()
  }
}

export const EmptyDay: Story = {
  render: () => <KitchenSchedule dayLabel="Saturday" tasks={[]} onToggle={() => {}} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No kitchen tasks. Enjoy the day off.")).toBeInTheDocument()
  }
}
