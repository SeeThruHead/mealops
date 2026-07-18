import { Text } from "@mantine/core"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { AppFrame, EmptyState, ErrorState, LoadingState } from "./AppFrame.tsx"

function Harness() {
  const [active, setActive] = useState("today")
  return (
    <AppFrame activeKey={active} onNavigate={setActive} userName="Shane">
      <Text>Active page: {active}</Text>
    </AppFrame>
  )
}

const meta = {
  title: "Frame/AppFrame",
  component: Harness,
  parameters: { layout: "fullscreen" }
} satisfies Meta<typeof Harness>

export default meta
type Story = StoryObj<typeof meta>

export const Shell: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("🍳 MealOps")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: /Pantry/ }))
    await expect(canvas.getByText("Active page: pantry")).toBeInTheDocument()
  }
}

export const Empty: StoryObj = {
  render: (args) => (
    <EmptyState
      title="No plan for this week yet"
      hint="Start a conversation with your planning agent to draft one."
      actionLabel="View last week"
      onAction={(args as any).onAction ?? (() => {})}
    />
  ),
  args: { onAction: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "View last week" }))
    await expect((args as any).onAction).toHaveBeenCalledOnce()
  }
}

export const Errored: StoryObj = {
  render: (args) => (
    <ErrorState detail="RpcError: pantry service unavailable" onRetry={(args as any).onRetry ?? (() => {})} />
  ),
  args: { onRetry: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("Something broke")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }))
    await expect((args as any).onRetry).toHaveBeenCalledOnce()
  }
}

export const Loading: StoryObj = {
  render: () => <LoadingState rows={4} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status", { name: "Loading" })).toBeInTheDocument()
  }
}
