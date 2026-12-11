import {
  Badge,
  Box,
  Group,
  Indicator,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
  UnstyledButton
} from "@mantine/core"
import { IconChefHat, IconCut, IconPackage, IconShoppingCart } from "@tabler/icons-react"
import dayjs from "dayjs"
import type { ReactNode } from "react"
import { MealSlotBadge, type MealSlot } from "../badges/MealSlotBadge.tsx"
import { memberOf } from "../theme.ts"

export type CalendarZoom = "week" | "month"

const asZoom = memberOf(["week", "month"] as const)

export interface CalendarMeal {
  readonly id: string
  readonly slot: MealSlot
  readonly title: string
  readonly cooked?: boolean
}

export interface CalendarMarker {
  readonly kind: "order" | "delivery" | "prep"
  readonly label: string
  readonly vendor?: string
}

export interface CalendarDay {
  readonly date: string
  readonly meals: ReadonlyArray<CalendarMeal>
  readonly markers: ReadonlyArray<CalendarMarker>
  readonly isDraft?: boolean
}

export interface CalendarProps {
  readonly days: ReadonlyArray<CalendarDay>
  readonly zoom: CalendarZoom
  readonly onZoomChange: (zoom: CalendarZoom) => void

  readonly anchorDate: string
  readonly today?: string
  readonly onSelectDay?: (date: string) => void

  readonly onSelectMarker?: (date: string, marker: CalendarMarker) => void
}

const markerIcon: Record<CalendarMarker["kind"], ReactNode> = {
  order: <IconShoppingCart size={12} stroke={1.8} />,
  delivery: <IconPackage size={12} stroke={1.8} />,
  prep: <IconCut size={12} stroke={1.8} />
}

const markerColor: Record<CalendarMarker["kind"], string> = {
  order: "amber",
  delivery: "sage",
  prep: "stone"
}

function MarkerChip({
  date,
  marker,
  onSelect
}: {
  date: string
  marker: CalendarMarker
  onSelect?: (date: string, marker: CalendarMarker) => void
}) {
  const chip = (
    <Badge
      size="sm"
      variant="light"
      color={markerColor[marker.kind]}
      leftSection={markerIcon[marker.kind]}
      styles={{ label: { textTransform: "none", fontWeight: 500 } }}
    >
      {marker.label}
    </Badge>
  )

  if (!onSelect) return chip

  return (
    <UnstyledButton
      aria-label={`${marker.kind}: ${marker.label}`}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(date, marker)
      }}
    >
      {chip}
    </UnstyledButton>
  )
}

function WeekDay({
  day,
  isToday,
  onSelectDay,
  onSelectMarker
}: {
  day: CalendarDay
  isToday: boolean
  onSelectDay?: (date: string) => void
  onSelectMarker?: (date: string, marker: CalendarMarker) => void
}) {
  const d = dayjs(day.date)

  const header = (
    <Group justify="space-between" wrap="nowrap" mb={6}>
      <div>
        <Text size="xs" fw={700} tt="uppercase" c={isToday ? "terracotta.6" : "stone.5"} style={{ letterSpacing: "0.08em" }}>
          {d.format("ddd")}
        </Text>
        <Indicator disabled={!isToday} color="terracotta" size={7} position="middle-end" offset={-8}>
          <Text style={{ fontFamily: "var(--mantine-font-family-headings)" }} fz={22} fw={600} lh={1}>
            {d.format("D")}
          </Text>
        </Indicator>
      </div>
      {day.isDraft && (
        <Badge size="xs" color="amber" variant="outline">
          draft
        </Badge>
      )}
    </Group>
  )

  const body = (
    <Stack gap={6}>
      {day.meals.map((meal) => (
        <Group key={meal.id} gap={6} wrap="nowrap" opacity={meal.cooked ? 0.5 : 1} align="flex-start">
          <MealSlotBadge slot={meal.slot} />
          <Text size="sm" lh={1.25} td={meal.cooked ? "line-through" : undefined} style={{ flex: 1 }}>
            {meal.title}
          </Text>
        </Group>
      ))}
      {day.markers.length > 0 && (
        <Group gap={4} mt={2}>
          {day.markers.map((m, i) => (
            <MarkerChip key={i} date={day.date} marker={m} onSelect={onSelectMarker} />
          ))}
        </Group>
      )}
      {day.meals.length === 0 && day.markers.length === 0 && (
        <Text size="xs" c="dimmed">
          —
        </Text>
      )}
    </Stack>
  )

  const cell = (
    <Paper p="md" radius="lg" withBorder h="100%" style={{ borderColor: isToday ? "var(--mantine-color-terracotta-4)" : undefined }}>
      {header}
      {body}
    </Paper>
  )

  if (!onSelectDay) return cell

  return (
    <UnstyledButton
      onClick={() => onSelectDay(day.date)}
      aria-label={`Open day ${day.date}`}
      style={{ display: "block", height: "100%" }}
    >
      {cell}
    </UnstyledButton>
  )
}

function MonthDay({
  day,
  isToday,
  onSelectDay
}: {
  day: CalendarDay
  isToday: boolean
  onSelectDay?: (date: string) => void
}) {
  const cell = (
    <Paper p="xs" radius="md" withBorder mih={84} style={{ borderColor: isToday ? "var(--mantine-color-terracotta-4)" : undefined }}>
      <Text size="sm" fw={isToday ? 700 : 500} c={isToday ? "terracotta.6" : undefined}>
        {dayjs(day.date).format("D")}
      </Text>
      <Group gap={3} mt={4}>
        {day.meals.slice(0, 4).map((m) => (
          <Box
            key={m.id}
            w={7}
            h={7}
            style={{
              borderRadius: 7,
              opacity: m.cooked ? 0.35 : 1,
              background: `var(--mantine-color-${slotDot(m.slot)}-5)`
            }}
            title={m.title}
          />
        ))}
        {day.markers.map((m, i) => (
          <Box key={`m${i}`} c={`${markerColor[m.kind]}.6`} display="inline-flex" title={m.label}>
            {markerIcon[m.kind]}
          </Box>
        ))}
      </Group>
    </Paper>
  )

  if (!onSelectDay) return cell

  return (
    <UnstyledButton onClick={() => onSelectDay(day.date)} aria-label={`Open day ${day.date}`} style={{ display: "block" }}>
      {cell}
    </UnstyledButton>
  )
}

const slotDot = (slot: MealSlot): string =>
  slot === "dinner" ? "terracotta" : slot === "lunch" ? "sage" : slot === "breakfast" ? "amber" : "stone"

export function Calendar({
  days,
  zoom,
  onZoomChange,
  anchorDate,
  today,
  onSelectDay,
  onSelectMarker
}: CalendarProps) {
  const byDate = new Map(days.map((d) => [d.date, d]))
  const anchor = dayjs(anchorDate)
  const emptyDay = (date: string): CalendarDay => ({ date, meals: [], markers: [] })

  return (
    <Stack>
      <Group justify="space-between" align="end">
        <div>
          <Text size="xs" fw={700} tt="uppercase" c="stone.5" style={{ letterSpacing: "0.12em" }}>
            {zoom === "week" ? "THIS WEEK" : "MONTH VIEW"}
          </Text>
          <Title order={2}>
            {zoom === "week"
              ? `Week of ${anchor.startOf("week").format("MMMM D")}`
              : anchor.format("MMMM YYYY")}
          </Title>
        </div>
        <SegmentedControl
          value={zoom}
          onChange={(v) => {
            const z = asZoom(v)

            if (z) onZoomChange(z)
          }}
          data={[
            { label: "Week", value: "week" },
            { label: "Month", value: "month" }
          ]}
        />
      </Group>

      {zoom === "week" ? (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 7 }} spacing="sm">
          {Array.from({ length: 7 }, (_, i) => {
            const date = anchor.startOf("week").add(i, "day").format("YYYY-MM-DD")

            return (
              <WeekDay
                key={date}
                day={byDate.get(date) ?? emptyDay(date)}
                isToday={date === today}
                onSelectDay={onSelectDay}
                onSelectMarker={onSelectMarker}
              />
            )
          })}
        </SimpleGrid>
      ) : (
        <SimpleGrid cols={7} spacing={6}>
          {(() => {
            const start = anchor.startOf("month")
            const lead = start.day()
            const padding: Array<ReactNode> = Array.from({ length: lead }, (_, i) => <div key={`pad-${i}`} />)

            const days: Array<ReactNode> = Array.from({ length: anchor.daysInMonth() }, (_, i) => {
              const date = start.add(i, "day").format("YYYY-MM-DD")

              return (
                <MonthDay
                  key={date}
                  day={byDate.get(date) ?? emptyDay(date)}
                  isToday={date === today}
                  onSelectDay={onSelectDay}
                />
              )
            })

            return [...padding, ...days]
          })()}
        </SimpleGrid>
      )}
    </Stack>
  )
}
