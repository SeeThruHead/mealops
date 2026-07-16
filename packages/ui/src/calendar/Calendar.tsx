import {
  Badge,
  Card,
  Group,
  Indicator,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  UnstyledButton
} from "@mantine/core"
import dayjs from "dayjs"
import { MealSlotBadge, type MealSlot } from "../badges/MealSlotBadge.tsx"
import { tokens, type VendorKey } from "../theme.ts"

export type CalendarZoom = "week" | "month"

export interface CalendarMeal {
  readonly id: string
  readonly slot: MealSlot
  readonly title: string
  readonly cooked?: boolean
}

export interface CalendarMarker {
  readonly kind: "order" | "delivery" | "prep"
  readonly label: string
  readonly vendor?: VendorKey
}

export interface CalendarDay {
  readonly date: string // YYYY-MM-DD
  readonly meals: ReadonlyArray<CalendarMeal>
  readonly markers: ReadonlyArray<CalendarMarker>
  readonly isDraft?: boolean
}

export interface CalendarProps {
  readonly days: ReadonlyArray<CalendarDay>
  readonly zoom: CalendarZoom
  readonly onZoomChange: (zoom: CalendarZoom) => void
  /** Anchor date: the week or month containing it is rendered. */
  readonly anchorDate: string
  readonly today?: string
  readonly onSelectDay?: (date: string) => void
}

const markerColor = (m: CalendarMarker): string =>
  m.kind === "prep" ? "indigo" : m.vendor ? tokens.vendor[m.vendor] : "gray"

const markerIcon: Record<CalendarMarker["kind"], string> = {
  order: "🛒",
  delivery: "📦",
  prep: "🔪"
}

function DayCell({
  day,
  compact,
  isToday,
  onSelect
}: {
  day: CalendarDay | undefined
  compact: boolean
  isToday: boolean
  onSelect?: (date: string) => void
}) {
  if (!day) return <Paper p="xs" opacity={0.35} />
  const inner = (
    <Stack gap={6} h="100%">
      <Group justify="space-between" gap={4}>
        <Indicator disabled={!isToday} color="teal" size={8} position="middle-end" offset={-6}>
          <Text size="sm" fw={isToday ? 700 : 500}>
            {dayjs(day.date).format(compact ? "D" : "ddd D")}
          </Text>
        </Indicator>
        {day.isDraft && (
          <Badge size="xs" color="yellow" variant="outline">
            draft
          </Badge>
        )}
      </Group>
      {compact ? (
        <Group gap={4}>
          {day.meals.length > 0 && (
            <Badge size="xs" variant="light" color="blue">
              {day.meals.length} meals
            </Badge>
          )}
          {day.markers.map((m, i) => (
            <Text key={i} span size="xs" aria-label={`${m.kind}: ${m.label}`}>
              {markerIcon[m.kind]}
            </Text>
          ))}
        </Group>
      ) : (
        <>
          {day.meals.map((meal) => (
            <Group key={meal.id} gap={4} wrap="nowrap" opacity={meal.cooked ? 0.55 : 1}>
              <MealSlotBadge slot={meal.slot} />
              <Text size="xs" lineClamp={1} td={meal.cooked ? "line-through" : undefined}>
                {meal.title}
              </Text>
            </Group>
          ))}
          {day.markers.map((m, i) => (
            <Badge key={i} size="xs" color={markerColor(m)} variant="dot">
              {markerIcon[m.kind]} {m.label}
            </Badge>
          ))}
        </>
      )}
    </Stack>
  )
  const card = (
    <Card p="xs" mih={compact ? 72 : 150} h="100%">
      {inner}
    </Card>
  )
  if (!onSelect) return card
  return (
    <UnstyledButton
      onClick={() => onSelect(day.date)}
      aria-label={`Open day ${day.date}`}
      style={{ display: "block", height: "100%" }}
    >
      {card}
    </UnstyledButton>
  )
}

export function Calendar({ days, zoom, onZoomChange, anchorDate, today, onSelectDay }: CalendarProps) {
  const byDate = new Map(days.map((d) => [d.date, d]))
  const anchor = dayjs(anchorDate)

  let cells: Array<string | null>
  if (zoom === "week") {
    const start = anchor.startOf("week")
    cells = Array.from({ length: 7 }, (_, i) => start.add(i, "day").format("YYYY-MM-DD"))
  } else {
    const start = anchor.startOf("month")
    const lead = start.day()
    const daysInMonth = anchor.daysInMonth()
    cells = [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => start.add(i, "day").format("YYYY-MM-DD"))
    ]
  }

  return (
    <Stack>
      <Group justify="space-between">
        <Text fw={700} size="lg">
          {zoom === "week"
            ? `Week of ${anchor.startOf("week").format("MMM D")}`
            : anchor.format("MMMM YYYY")}
        </Text>
        <SegmentedControl
          value={zoom}
          onChange={(v) => onZoomChange(v as CalendarZoom)}
          data={[
            { label: "Week", value: "week" },
            { label: "Month", value: "month" }
          ]}
        />
      </Group>
      <SimpleGrid cols={7} spacing="xs">
        {cells.map((date, i) =>
          date === null ? (
            <Paper key={`pad-${i}`} p="xs" opacity={0} />
          ) : (
            <DayCell
              key={date}
              day={byDate.get(date) ?? { date, meals: [], markers: [] }}
              compact={zoom === "month"}
              isToday={date === today}
              onSelect={onSelectDay}
            />
          )
        )}
      </SimpleGrid>
    </Stack>
  )
}
