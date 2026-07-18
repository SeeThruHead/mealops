import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { OrdersBoard, type BoardOrder } from "./OrdersBoard.tsx"

const orders: ReadonlyArray<BoardOrder> = [
  {
    id: "o1",
    vendorName: "Voilà",
    methodKind: "Delivery",
    status: "proposed",
    orderByDate: "2026-07-20",
    etaDate: "2026-07-22",
    dueToday: true,
    items: [
      { id: "l1", name: "Chicken thighs", quantity: "1.5 kg" },
      { id: "l2", name: "Jasmine rice", quantity: "2 kg" },
      { id: "l3", name: "Broccoli", quantity: "3 heads" }
    ]
  },
  {
    id: "o2",
    vendorName: "Butcher",
    methodKind: "WalkUp",
    status: "proposed",
    orderByDate: "2026-07-23",
    items: [{ id: "l4", name: "Chuck roast", quantity: "2 kg", note: "for the braise" }]
  },
  {
    id: "o3",
    vendorName: "Fishmonger",
    methodKind: "WalkUp",
    status: "placed",
    orderByDate: "2026-07-24",
    items: [{ id: "l5", name: "Salmon fillets", quantity: "4" }]
  },
  {
    id: "o4",
    vendorName: "Voilà",
    methodKind: "Delivery",
    status: "arrived",
    orderByDate: "2026-07-13",
    items: [{ id: "l6", name: "Soy sauce", quantity: "1 bottle" }]
  }
]

const meta = {
  title: "Orders/OrdersBoard",
  component: OrdersBoard
} satisfies Meta<typeof OrdersBoard>

export default meta
type Story = StoryObj<typeof meta>

export const Board: Story = {
  args: { orders },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("NEXT UP")).toBeInTheDocument()
    await expect(canvas.getByText("AFTER THAT")).toBeInTheDocument()
    await expect(canvas.getByText(/Chicken thighs/)).toBeInTheDocument()
    // arrived order is collapsed out of view by default
    await expect(canvas.queryByText(/Soy sauce/)).not.toBeVisible()
  }
}

export const HistoryExpands: Story = {
  args: { orders },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Toggle order history" }))
    await waitFor(() => expect(canvas.getByText(/Soy sauce/)).toBeVisible())
  }
}

export const VendorFilter: Story = {
  args: { orders },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("checkbox", { name: "Butcher" }))
    await expect(canvas.getByText(/Chuck roast/)).toBeInTheDocument()
    await expect(canvas.queryByText(/Chicken thighs/)).not.toBeInTheDocument()
    await expect(canvas.queryByText("ARRIVED")).not.toBeInTheDocument()
  }
}

export const AllArrived: Story = {
  args: { orders: orders.filter((o) => o.status === "arrived") },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing to order")).toBeInTheDocument()
    await expect(canvas.getByText("ARRIVED")).toBeInTheDocument()
  }
}
