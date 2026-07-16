import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { JournalTimeline, NoteComposer } from "./Journal.tsx"

const meta = {
  title: "Journal/JournalTimeline",
  component: JournalTimeline,
  args: {
    notes: [
      {
        id: "1",
        at: "2026-07-16 09:12",
        author: "user" as const,
        text: "Ate Subway twice this week, wasn't feeling the wok.",
        tags: ["honesty"]
      },
      {
        id: "2",
        at: "2026-07-16 09:15",
        author: "agent" as const,
        text: "Noted — swapped Thursday wok night for a reheat night and lightened Friday. Freezer chicken burn-down continues.",
        tags: ["plan-adjustment"]
      },
      {
        id: "3",
        at: "2026-07-14 08:00",
        author: "user" as const,
        text: "BP this morning: 138/88.",
        tags: ["labs"]
      }
    ]
  }
} satisfies Meta<typeof JournalTimeline>

export default meta
type Story = StoryObj<typeof meta>

export const Timeline: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("🤖 agent")).toBeInTheDocument()
    await expect(canvas.getByText(/BP this morning/)).toBeInTheDocument()
  }
}

export const Empty: Story = {
  args: { notes: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/No notes yet/)).toBeInTheDocument()
  }
}

export const Composer: StoryObj = {
  render: (args: { onSubmit?: (t: string) => void }) => <NoteComposer onSubmit={args.onSubmit ?? (() => {})} />,
  args: { onSubmit: fn() },
  play: async ({ args, canvas }) => {
    const box = canvas.getByRole("textbox", { name: "New note" })
    const btn = canvas.getByRole("button", { name: "Add note" })
    await expect(btn).toBeDisabled()
    await userEvent.type(box, "Bought a brisket off-plan, deal with it")
    await userEvent.click(btn)
    await expect((args as any).onSubmit).toHaveBeenCalledWith("Bought a brisket off-plan, deal with it")
    await expect(box).toHaveValue("")
  }
}
