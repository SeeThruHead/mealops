import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { ShoppingList } from "./VendorOrderCard.tsx"
import { VendorOrderCard, type OrderLineItem } from "./VendorOrderCard.tsx"

const meta = {
  title: "Orders/VendorOrderCard",
  component: VendorOrderCard,
  args: {
    vendorName: "Voilà",
    methodKind: "Delivery",
    status: "proposed",
    orderByDate: "2026-07-20",
    etaDate: "2026-07-22",
    items: [
      { id: "1", name: "Jasmine rice", quantity: "2 kg" },
      { id: "2", name: "Soy sauce", quantity: "1 bottle", note: "below par" },
      { id: "3", name: "Greek yogurt 0%", quantity: "2 tubs" }
    ]
  }
} satisfies Meta<typeof VendorOrderCard>

export default meta

type Story = StoryObj<typeof meta>

export const ProposedDueToday: Story = {
  args: { dueToday: true, onMarkPlaced: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("order today")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Mark placed" }))
    await expect(args.onMarkPlaced).toHaveBeenCalledOnce()
  }
}

export const PlacedAwaitingDelivery: Story = {
  args: { status: "placed", onMarkArrived: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Mark arrived" }))
    await expect(args.onMarkArrived).toHaveBeenCalledOnce()
  }
}

function IntakeHarness() {
  const [items, setItems] = useState<ReadonlyArray<OrderLineItem>>([
    { id: "1", name: "Salmon fillets", quantity: "2 × 150 g" },
    { id: "2", name: "Whole chicken", quantity: "1" }
  ])

  return (
    <VendorOrderCard
      vendorName="Fishmonger"
      methodKind="WalkUp"
      status="placed"
      orderByDate="2026-07-21"
      items={items}
      onToggleItem={(id) =>
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, received: !i.received } : i)))
      }
    />
  )
}

export const DeliveryIntake: Story = {
  render: () => <IntakeHarness />,
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: /Salmon fillets/ })
    await userEvent.click(box)
    await expect(box).toBeChecked()
  }
}

export const EmptyList: Story = {
  render: () => <ShoppingList orders={[]} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing to order. You're stocked.")).toBeInTheDocument()
  }
}
