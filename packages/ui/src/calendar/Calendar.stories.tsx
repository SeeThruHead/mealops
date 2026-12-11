import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { Calendar, type CalendarDay, type CalendarZoom } from "./Calendar.tsx"

const onSelectMarkerSpy = fn()

const week: ReadonlyArray<CalendarDay> = [
  {
    date: "2026-07-19",
    meals: [
      { id: "1", slot: "dinner", title: "Sunday roast chicken", cooked: true },
      { id: "1b", slot: "dessert", title: "Creami: chocolate PB" }
    ],
    markers: [
      { kind: "prep", label: "Butcher chicken" },
      { kind: "order", label: "Voila order", vendor: "voila" }
    ]
  },
  {
    date: "2026-07-20",
    meals: [{ id: "2", slot: "dinner", title: "Chuck braise (Dutch oven)" }],
    markers: [{ kind: "prep", label: "Carcass → stock" }]
  },
  {
    date: "2026-07-21",
    meals: [{ id: "3", slot: "dinner", title: "Pad krapow" }],
    markers: [{ kind: "prep", label: "Buy salmon on walk", vendor: "fishmonger" }]
  },
  {
    date: "2026-07-22",
    meals: [{ id: "4", slot: "dinner", title: "Salmon + rice + veg" }],
    markers: [{ kind: "delivery", label: "Voila arrives", vendor: "voila" }]
  },
  { date: "2026-07-23", meals: [{ id: "5", slot: "dinner", title: "Braise rigatoni" }], markers: [] },
  { date: "2026-07-24", meals: [{ id: "6", slot: "dinner", title: "Beef & broccoli" }], markers: [] },
  {
    date: "2026-07-25",
    meals: [{ id: "7", slot: "dinner", title: "Braise tacos" }],
    markers: [],
    isDraft: true
  }
]

function Harness({
  initialZoom = "week",
  onSelectDay = fn(),
  onSelectMarker = fn()
}: {
  initialZoom?: CalendarZoom
  onSelectDay?: ReturnType<typeof fn>
  onSelectMarker?: ReturnType<typeof fn>
}) {
  const [zoom, setZoom] = useState<CalendarZoom>(initialZoom)

  return (
    <Calendar
      days={week}
      zoom={zoom}
      onZoomChange={setZoom}
      anchorDate="2026-07-22"
      today="2026-07-22"
      onSelectDay={onSelectDay}
      onSelectMarker={onSelectMarker}
    />
  )
}

const meta = {
  title: "Calendar/Calendar",
  component: Harness
} satisfies Meta<typeof Harness>

export default meta

type Story = StoryObj<typeof meta>

export const WeekView: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Pad krapow")).toBeInTheDocument()
    await expect(canvas.getByText(/Buy salmon on walk/)).toBeInTheDocument()
    await expect(canvas.getByText("draft")).toBeInTheDocument()
  }
}

export const MarkerClick: Story = {
  render: () => <Harness onSelectMarker={onSelectMarkerSpy} />,
  play: async ({ canvas }) => {
    onSelectMarkerSpy.mockClear()
    await userEvent.click(canvas.getByRole("button", { name: "prep: Butcher chicken" }))
    await expect(onSelectMarkerSpy).toHaveBeenCalled()
  }
}

export const ZoomToMonth: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Month" }))
    await expect(canvas.getByText("July 2026")).toBeInTheDocument()
  }
}

export const SelectDay: Story = {
  render: (args) => <Harness onSelectDay={args.onSelectDay} />,
  args: { onSelectDay: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Open day 2026-07-21" }))
    await expect(args.onSelectDay).toHaveBeenCalledWith("2026-07-21")
  }
}
