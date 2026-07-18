import { Badge, Box, Button, Card, Checkbox, Collapse, Divider, Grid, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core"
import { useState } from "react"
import { heroGradient } from "../../recipes/heroGradient.ts"
import {
  mockConfig,
  mockDays,
  mockMacroPlan,
  mockMonth,
  mockOrdersTimeline,
  mockPantryStatus,
  mockRecipeBodies,
  mockRecipeIndex,
  mockWeekStrip,
  palette as p,
  type MockDayDetail
} from "./mockData.ts"

/**
 * Round 3 — V1 Ledger refined per stakeholder feedback:
 * - side panes full height, FIXED (never scroll)
 * - middle pane full height, SCROLLABLE — the cooking companion
 * - zero temporal content in the middle; orders live right
 * - meals expand INLINE to the full recipe
 * - fullscreen mode for the middle pane
 * - bands: bottom day-by-day strip of large cards (stakeholder idea) as one
 *   variant; journal/prep-chain bands are dead
 */

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: "0.12em", color: p.inkSoft }}>
    {children}
  </Text>
)

const Serif = ({ children, size = 30 }: { children: string; size?: number }) => (
  <Text style={{ fontFamily: p.serif, fontSize: size, color: p.ink, lineHeight: 1.12 }} fw={600}>
    {children}
  </Text>
)

type Focus = "calendar" | "orders" | "recipes"

const useDash = () => {
  const [day, setDay] = useState(22)
  const [focus, setFocus] = useState<Focus>("calendar")
  const [fullscreen, setFullscreen] = useState(false)
  const detail: MockDayDetail = mockDays[day] ?? mockDays[22]
  return { day, setDay, focus, setFocus, fullscreen, setFullscreen, detail }
}
type Dash = ReturnType<typeof useDash>

// ---------- right: temporal ----------

function MonthCalendar({ selected, onSelect }: { selected: number; onSelect: (d: number) => void }) {
  const cells: Array<number | null> = [
    ...Array.from({ length: mockMonth.firstWeekday }, () => null),
    ...Array.from({ length: mockMonth.daysInMonth }, (_, i) => i + 1)
  ]
  return (
    <div>
      <Group justify="space-between" mb={6}>
        <Serif size={20}>{mockMonth.label}</Serif>
        <Kicker>WEEK 1 ACTIVE</Kicker>
      </Group>
      <Grid columns={7} gutter={4}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Grid.Col span={1} key={`${d}${i}`}>
            <Text size="xs" ta="center" style={{ color: p.inkSoft }}>{d}</Text>
          </Grid.Col>
        ))}
        {cells.map((d, i) => (
          <Grid.Col span={1} key={i}>
            {d === null ? (
              <div />
            ) : (
              <UnstyledButton
                onClick={() => onSelect(d)}
                aria-label={`View July ${d}`}
                style={{
                  width: "100%",
                  borderRadius: 8,
                  padding: "4px 0",
                  textAlign: "center",
                  border: d === selected ? `1.5px solid ${p.accent}` : "1.5px solid transparent",
                  background: mockMonth.planned[d] ? "#FFF7F0" : "transparent",
                  opacity: d <= mockMonth.cookedThrough && mockMonth.planned[d] ? 0.55 : 1
                }}
              >
                <Text size="sm" style={{ color: d === selected ? p.accent : p.ink }} fw={d === selected ? 700 : 400}>
                  {d}
                </Text>
                <Group gap={2} justify="center" mih={6}>
                  {mockMonth.planned[d] && <Box w={4} h={4} style={{ borderRadius: 4, background: p.accent }} />}
                  {mockMonth.markers[d] && <Box w={4} h={4} style={{ borderRadius: 4, background: p.sage }} />}
                </Group>
              </UnstyledButton>
            )}
          </Grid.Col>
        ))}
      </Grid>
    </div>
  )
}

function TemporalColumn({ dash }: { dash: Dash }) {
  const tabs: ReadonlyArray<[Focus, string]> = [
    ["calendar", "Calendar"],
    ["orders", "Orders"],
    ["recipes", "Recipes"]
  ]
  return (
    <Stack gap="md">
      <Group gap={6}>
        {tabs.map(([key, label]) => (
          <UnstyledButton
            key={key}
            onClick={() => dash.setFocus(key)}
            style={{
              padding: "4px 12px",
              borderRadius: 999,
              border: `1px solid ${dash.focus === key ? p.accent : p.border}`,
              background: dash.focus === key ? "#FFF3EA" : "transparent"
            }}
          >
            <Text size="xs" fw={600} style={{ color: dash.focus === key ? p.accent : p.inkSoft }}>
              {label}
            </Text>
          </UnstyledButton>
        ))}
      </Group>
      {dash.focus === "calendar" && (
        <>
          <MonthCalendar selected={dash.day} onSelect={dash.setDay} />
          <Divider color={p.border} />
          <div>
            <Kicker>ORDERS NEXT</Kicker>
            <Stack gap={8} mt={4}>
              {mockOrdersTimeline.map((o) => (
                <Group key={`${o.when}${o.vendor}`} wrap="nowrap" align="baseline">
                  <Text size="xs" fw={700} w={52} style={{ color: p.inkSoft }}>{o.when}</Text>
                  <div style={{ flex: 1 }}>
                    <Group gap={6}>
                      <Text size="sm" fw={600} style={{ color: p.ink }}>{o.vendor}</Text>
                      <Badge size="xs" variant="light" color={o.status === "arriving" ? "orange" : "gray"}>{o.status}</Badge>
                    </Group>
                    <Text size="xs" style={{ color: p.inkSoft }}>{o.detail}</Text>
                  </div>
                </Group>
              ))}
            </Stack>
          </div>
        </>
      )}
      {dash.focus === "orders" && (
        <div>
          <Kicker>ORDER TIMELINE</Kicker>
          <Stack gap={8} mt={4}>
            {mockOrdersTimeline.map((o) => (
              <Group key={`${o.when}${o.vendor}`} wrap="nowrap" align="baseline">
                <Text size="xs" fw={700} w={52} style={{ color: p.inkSoft }}>{o.when}</Text>
                <div style={{ flex: 1 }}>
                  <Text size="sm" fw={600} style={{ color: p.ink }}>{o.vendor} — {o.status}</Text>
                  <Text size="xs" style={{ color: p.inkSoft }}>{o.detail}</Text>
                </div>
              </Group>
            ))}
          </Stack>
        </div>
      )}
      {dash.focus === "recipes" && (
        <div>
          <Kicker>THIS WEEK'S RECIPES</Kicker>
          <Stack gap={8} mt={4}>
            {mockRecipeIndex.map((r) => (
              <Group key={r.name} wrap="nowrap" gap={10}>
                <Box w={34} h={34} style={{ borderRadius: 8, background: heroGradient(r.name), flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <Text size="sm" fw={600} style={{ color: p.ink }}>{r.name}</Text>
                  <Text size="xs" style={{ color: p.inkSoft }}>{r.meta}</Text>
                </div>
                <Text size="xs" fw={600} style={{ color: p.accent }}>{r.when}</Text>
              </Group>
            ))}
          </Stack>
        </div>
      )}
    </Stack>
  )
}

// ---------- left: ops ----------

function OpsColumn() {
  const tier = (title: string, tone: string, rows: ReadonlyArray<{ name: string; detail: string }>) => (
    <div key={title}>
      <Group gap={6} mb={2}>
        <Box w={7} h={7} style={{ borderRadius: 7, background: tone }} />
        <Kicker>{title}</Kicker>
      </Group>
      <Stack gap={2} mb={10}>
        {rows.map((r) => (
          <Group key={r.name} justify="space-between" wrap="nowrap">
            <Text size="sm" style={{ color: p.ink }}>{r.name}</Text>
            <Text size="xs" style={{ color: p.inkSoft, whiteSpace: "nowrap" }}>{r.detail}</Text>
          </Group>
        ))}
      </Stack>
    </div>
  )
  return (
    <Stack gap="md">
      <div>
        <Kicker>PANTRY</Kicker>
        <Box mt={6}>
          {tier("LOW NOW", p.accent, mockPantryStatus.lowNow)}
          {tier("LOW THIS WEEK", p.amber, mockPantryStatus.lowDuringWeek)}
          {tier("LOW AFTER WEEK", p.inkSoft, mockPantryStatus.lowAfterWeek)}
          {tier("EAT ME DOWN", p.sage, mockPantryStatus.eatMeDown)}
        </Box>
      </div>
      <Divider color={p.border} />
      <div>
        <Kicker>TARGETS</Kicker>
        <Group gap="lg" mt={2}>
          <div>
            <Serif size={22}>{String(mockConfig.targets.kcal)}</Serif>
            <Text size="xs" style={{ color: p.inkSoft }}>kcal / day</Text>
          </div>
          <div>
            <Serif size={22}>{`${mockConfig.targets.protein}g`}</Serif>
            <Text size="xs" style={{ color: p.inkSoft }}>protein / day</Text>
          </div>
        </Group>
      </div>
      <div>
        <Kicker>THIS WEEK VS TARGET</Kicker>
        <Group gap="xs" grow mt={4}>
          {mockMacroPlan.days.map((d, i) => (
            <div key={i}>
              <Progress value={(d.kcal / 2000) * 100} color="orange" size="xs" />
            </div>
          ))}
        </Group>
      </div>
      <div>
        <Kicker>VENDORS</Kicker>
        <Stack gap={0} mt={2}>
          {mockConfig.household.map((h) => (
            <Group key={h.k} justify="space-between">
              <Text size="sm" style={{ color: p.ink }}>{h.k}</Text>
              <Text size="xs" style={{ color: p.inkSoft }}>{h.v}</Text>
            </Group>
          ))}
        </Stack>
      </div>
      <div>
        <Kicker>STANDING GUIDANCE</Kicker>
        <Text size="sm" mt={2} style={{ color: p.ink, fontStyle: "italic" }}>
          “{mockConfig.guidance}”
        </Text>
      </div>
    </Stack>
  )
}

// ---------- middle: the action pane ----------

function ExpandableMeal({ meal }: { meal: MockDayDetail["meals"][number] }) {
  const [cooked, setCooked] = useState(meal.cooked)
  const [open, setOpen] = useState(false)
  const body = mockRecipeBodies[meal.title]
  return (
    <Card padding="md" radius="lg" style={{ background: p.card, border: `1px solid ${p.border}` }}>
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <UnstyledButton onClick={() => setOpen(!open)} aria-label={`Toggle recipe: ${meal.title}`} style={{ flex: 1 }}>
          <Group gap={8} align="baseline">
            <Kicker>{meal.slot.toUpperCase()}</Kicker>
            <Badge size="xs" variant="light" color={meal.kind === "cook" ? "orange" : meal.kind === "reheat" ? "teal" : "gray"}>
              {meal.kind}
            </Badge>
          </Group>
          <Serif size={20}>{meal.title}</Serif>
          <Text size="xs" style={{ color: p.inkSoft }}>
            {meal.minutes ? `${meal.minutes} min · ` : ""}
            <span style={{ color: p.accent, fontWeight: 600 }}>{meal.kcal} kcal</span> · {meal.protein}g protein
            {body ? (open ? "  · hide recipe" : "  · show recipe") : ""}
          </Text>
        </UnstyledButton>
        <Checkbox
          checked={cooked}
          onChange={() => setCooked(!cooked)}
          color="orange"
          label={<Text size="xs" style={{ color: p.inkSoft }}>{cooked ? "cooked" : "cook"}</Text>}
        />
      </Group>
      {meal.note && (
        <Text size="sm" mt={4} style={{ color: p.inkSoft }}>{meal.note}</Text>
      )}
      {body && (
        <Collapse in={open}>
          <Divider my="sm" color={p.border} />
          <Grid gutter="lg">
            <Grid.Col span={5}>
              <Kicker>INGREDIENTS</Kicker>
              <Stack gap={3} mt={6}>
                {body.ingredients.map(([qty, name]) => (
                  <Group key={`${qty}${name}`} gap={8} wrap="nowrap" align="baseline">
                    <Text size="sm" fw={600} w={70} style={{ color: p.accent, flexShrink: 0 }}>{qty}</Text>
                    <Text size="sm" style={{ color: p.ink }}>{name}</Text>
                  </Group>
                ))}
              </Stack>
            </Grid.Col>
            <Grid.Col span={7}>
              <Kicker>METHOD</Kicker>
              <Stack gap={6} mt={6}>
                {body.steps.map((s, i) => (
                  <Group key={s} gap={8} wrap="nowrap" align="baseline">
                    <Text size="sm" fw={700} style={{ color: p.inkSoft, flexShrink: 0 }}>{i + 1}.</Text>
                    <Text size="sm" style={{ color: p.ink }}>{s}</Text>
                  </Group>
                ))}
              </Stack>
            </Grid.Col>
          </Grid>
        </Collapse>
      )}
    </Card>
  )
}

function ActionPane({ dash }: { dash: Dash }) {
  return (
    <Stack gap="md">
      <Group justify="space-between" align="baseline" wrap="nowrap">
        <div>
          <Kicker>{dash.detail.theme.toUpperCase()}</Kicker>
          <Serif size={26}>{dash.detail.label}</Serif>
        </div>
        <Button
          size="xs"
          variant={dash.fullscreen ? "filled" : "light"}
          onClick={() => dash.setFullscreen(!dash.fullscreen)}
        >
          {dash.fullscreen ? "Exit cooking mode" : "Cooking mode"}
        </Button>
      </Group>
      <Stack gap="sm">
        {dash.detail.meals.map((m) => (
          <ExpandableMeal key={`${dash.day}-${m.title}`} meal={m} />
        ))}
      </Stack>
      <div>
        <Kicker>TASKS</Kicker>
        <Stack gap={6} mt={6}>
          {dash.detail.tasks.map((t) => (
            <TaskRow key={t.title} title={t.title} initial={t.done} />
          ))}
          {dash.detail.tasks.length === 0 && <Text size="sm" style={{ color: p.inkSoft }}>Nothing to prep.</Text>}
        </Stack>
      </div>
    </Stack>
  )
}

function TaskRow({ title, initial }: { title: string; initial: boolean }) {
  const [done, setDone] = useState(initial)
  return (
    <Checkbox
      checked={done}
      onChange={() => setDone(!done)}
      color="orange"
      label={
        <Text size="sm" td={done ? "line-through" : undefined} style={{ color: done ? p.inkSoft : p.ink }}>
          {title}
        </Text>
      }
    />
  )
}

// ---------- bottom band: day-by-day strip of large cards ----------

function DayStrip({ dash }: { dash: Dash }) {
  return (
    <Group gap="sm" wrap="nowrap" align="stretch" style={{ overflowX: "auto" }}>
      {mockWeekStrip.map((d) => {
        const num = Number(d.day.split(" ")[1])
        const selected = num === dash.day
        return (
          <UnstyledButton
            key={d.day}
            onClick={() => dash.setDay(num)}
            aria-label={`Strip: ${d.day}`}
            style={{ flex: "1 0 150px" }}
          >
            <Card
              padding="sm"
              radius="lg"
              h="100%"
              style={{
                background: p.card,
                border: `1.5px solid ${selected ? p.accent : p.border}`,
                opacity: d.cooked ? 0.6 : 1
              }}
            >
              <Box h={44} mb={6} style={{ borderRadius: 8, background: heroGradient(d.meals[0]) }} />
              <Text size="xs" fw={700} style={{ color: selected ? p.accent : p.inkSoft }}>{d.day}</Text>
              {d.meals.map((m) => (
                <Text key={m} size="sm" lineClamp={1} style={{ color: p.ink }} td={d.cooked ? "line-through" : undefined}>
                  {m}
                </Text>
              ))}
            </Card>
          </UnstyledButton>
        )
      })}
    </Group>
  )
}

// ---------- assembly ----------

const SideCard = ({ children }: { children: React.ReactNode }) => (
  <Card
    padding="lg"
    radius="lg"
    style={{ background: p.card, border: `1px solid ${p.border}`, height: "100%", overflow: "hidden" }}
  >
    {children}
  </Card>
)

function Shell({ dash, dayStrip = false }: { dash: Dash; dayStrip?: boolean }) {
  if (dash.fullscreen) {
    return (
      <Box p="xl" style={{ background: p.ground, minHeight: "100vh" }}>
        <Box maw={860} mx="auto">
          <ActionPane dash={dash} />
        </Box>
      </Box>
    )
  }
  return (
    <Box p="lg" style={{ background: p.ground, height: "100vh", display: "flex", flexDirection: "column", gap: 16 }}>
      <Group justify="space-between" align="baseline">
        <Group gap={10} align="baseline">
          <Serif size={22}>MealOps</Serif>
          <Kicker>WEEK 1 · FREEZER BURN-DOWN, BRAISE BACKBONE</Kicker>
        </Group>
      </Group>
      <Grid gutter="lg" style={{ flex: 1, minHeight: 0 }} align="stretch">
        <Grid.Col span={4} style={{ height: "100%" }}>
          <SideCard><OpsColumn /></SideCard>
        </Grid.Col>
        <Grid.Col span={4} style={{ height: "100%" }}>
          <Card
            padding="lg"
            radius="lg"
            style={{ background: p.card, border: `1px solid ${p.border}`, height: "100%", overflowY: "auto" }}
          >
            <ActionPane dash={dash} />
          </Card>
        </Grid.Col>
        <Grid.Col span={4} style={{ height: "100%" }}>
          <SideCard><TemporalColumn dash={dash} /></SideCard>
        </Grid.Col>
      </Grid>
      {dayStrip && <DayStrip dash={dash} />}
    </Box>
  )
}

/** Round 3 refined layout, bandless. */
export function R3Refined() {
  const dash = useDash()
  return <Shell dash={dash} />
}

/** Round 3 refined layout + the bottom day-by-day strip of large cards. */
export function R3WithDayStrip() {
  const dash = useDash()
  return <Shell dash={dash} dayStrip />
}
