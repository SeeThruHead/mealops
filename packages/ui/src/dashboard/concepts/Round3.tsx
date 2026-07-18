import { ActionIcon, Badge, Box, Button, Card, Checkbox, Collapse, Divider, Grid, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { useState } from "react"
import {
  mockConfig,
  mockDays,
  mockMacroPlan,
  mockMonth,
  mockOrdersTimeline,
  mockPantryStatus,
  mockRecipeBodies,
  mockRecipeIndex,
  mockStripDays,
  type MockDayDetail
} from "./mockData.ts"

/**
 * Round 3 (revised per verdict) — everything speaks THEME TOKENS so the chosen
 * palette and colour scheme apply: no hardcoded surface hexes here.
 * - side panes full height, fixed; middle full height, scrollable
 * - zero temporal content in the middle
 * - cooking mode auto-expands every recipe
 * - bottom day strip: info-dense, today-forward (past behind a chevron)
 */

const vAccent = "var(--mantine-color-terracotta-5)"
const vGood = "var(--mantine-color-sage-6)"
const vWarn = "var(--mantine-color-amber-6)"
const vBorder = "var(--mantine-color-default-border)"

const TODAY = 18

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.12em" }}>
    {children}
  </Text>
)

const Serif = ({ children, size = 30 }: { children: string; size?: number }) => (
  <Text fw={600} style={{ fontFamily: "var(--mantine-font-family-headings)", fontSize: size, lineHeight: 1.12 }}>
    {children}
  </Text>
)

type Focus = "calendar" | "orders" | "recipes"

const useDash = () => {
  const [day, setDay] = useState(TODAY)
  const [focus, setFocus] = useState<Focus>("calendar")
  const [fullscreen, setFullscreen] = useState(false)
  const detail: MockDayDetail = mockDays[day] ?? mockDays[18]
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
            <Text size="xs" ta="center" c="dimmed">{d}</Text>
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
                  border: d === selected ? `1.5px solid ${vAccent}` : "1.5px solid transparent",
                  background: mockMonth.planned[d] ? "light-dark(var(--mantine-color-terracotta-0), color-mix(in srgb, var(--mantine-color-terracotta-9) 45%, transparent))" : "transparent",
                  opacity: d <= mockMonth.cookedThrough && mockMonth.planned[d] ? 0.55 : 1
                }}
              >
                <Text size="sm" c={d === selected ? "terracotta.6" : undefined} fw={d === selected ? 700 : 400}>
                  {d}
                </Text>
                <Group gap={2} justify="center" mih={6}>
                  {mockMonth.planned[d] && <Box w={4} h={4} style={{ borderRadius: 4, background: vAccent }} />}
                  {mockMonth.markers[d] && <Box w={4} h={4} style={{ borderRadius: 4, background: vGood }} />}
                </Group>
              </UnstyledButton>
            )}
          </Grid.Col>
        ))}
      </Grid>
    </div>
  )
}

function OrderRows() {
  return (
    <Stack gap={8} mt={4}>
      {mockOrdersTimeline.map((o) => (
        <Group key={`${o.when}${o.vendor}`} wrap="nowrap" align="baseline">
          <Text size="xs" fw={700} w={52} c="dimmed">{o.when}</Text>
          <div style={{ flex: 1 }}>
            <Group gap={6}>
              <Text size="sm" fw={600}>{o.vendor}</Text>
              <Badge size="xs" variant="light" color={o.status === "arriving" ? "terracotta" : "stone"}>{o.status}</Badge>
            </Group>
            <Text size="xs" c="dimmed">{o.detail}</Text>
          </div>
        </Group>
      ))}
    </Stack>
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
          <Button
            key={key}
            size="compact-xs"
            radius="xl"
            variant={dash.focus === key ? "light" : "subtle"}
            color={dash.focus === key ? "terracotta" : "stone"}
            onClick={() => dash.setFocus(key)}
          >
            {label}
          </Button>
        ))}
      </Group>
      {dash.focus === "calendar" && (
        <>
          <MonthCalendar selected={dash.day} onSelect={dash.setDay} />
          <Divider />
          <div>
            <Kicker>ORDERS NEXT</Kicker>
            <OrderRows />
          </div>
        </>
      )}
      {dash.focus === "orders" && (
        <div>
          <Kicker>ORDER TIMELINE</Kicker>
          <OrderRows />
        </div>
      )}
      {dash.focus === "recipes" && (
        <div>
          <Kicker>THIS WEEK'S RECIPES</Kicker>
          <Stack gap={8} mt={4}>
            {mockRecipeIndex.map((r) => (
              <Group key={r.name} wrap="nowrap" gap={10} justify="space-between">
                <div>
                  <Text size="sm" fw={600}>{r.name}</Text>
                  <Text size="xs" c="dimmed">{r.meta}</Text>
                </div>
                <Text size="xs" fw={600} c="terracotta.6">{r.when}</Text>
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
            <Text size="sm">{r.name}</Text>
            <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>{r.detail}</Text>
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
          {tier("LOW NOW", vAccent, mockPantryStatus.lowNow)}
          {tier("LOW THIS WEEK", vWarn, mockPantryStatus.lowDuringWeek)}
          {tier("LOW AFTER WEEK", "var(--mantine-color-stone-5)", mockPantryStatus.lowAfterWeek)}
          {tier("EAT ME DOWN", vGood, mockPantryStatus.eatMeDown)}
        </Box>
      </div>
      <Divider />
      <div>
        <Kicker>TARGETS</Kicker>
        <Group gap="lg" mt={2}>
          <div>
            <Serif size={22}>{String(mockConfig.targets.kcal)}</Serif>
            <Text size="xs" c="dimmed">kcal / day</Text>
          </div>
          <div>
            <Serif size={22}>{`${mockConfig.targets.protein}g`}</Serif>
            <Text size="xs" c="dimmed">protein / day</Text>
          </div>
        </Group>
      </div>
      <div>
        <Kicker>THIS WEEK VS TARGET</Kicker>
        <Group gap="xs" grow mt={4}>
          {mockMacroPlan.days.map((d, i) => (
            <Progress key={i} value={(d.kcal / 2000) * 100} color="terracotta" size="xs" />
          ))}
        </Group>
      </div>
      <div>
        <Kicker>VENDORS</Kicker>
        <Stack gap={0} mt={2}>
          {mockConfig.household.map((h) => (
            <Group key={h.k} justify="space-between">
              <Text size="sm">{h.k}</Text>
              <Text size="xs" c="dimmed">{h.v}</Text>
            </Group>
          ))}
        </Stack>
      </div>
      <div>
        <Kicker>STANDING GUIDANCE</Kicker>
        <Text size="sm" mt={2} fs="italic">
          “{mockConfig.guidance}”
        </Text>
      </div>
    </Stack>
  )
}

// ---------- middle: the action pane ----------

function ExpandableMeal({ meal, defaultOpen = false }: { meal: MockDayDetail["meals"][number]; defaultOpen?: boolean }) {
  const [cooked, setCooked] = useState(meal.cooked)
  const [open, setOpen] = useState(defaultOpen)
  const body = mockRecipeBodies[meal.title]
  return (
    <Card padding="md" radius="lg">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <UnstyledButton onClick={() => setOpen(!open)} aria-label={`Toggle recipe: ${meal.title}`} style={{ flex: 1 }}>
          <Group gap={8} align="baseline">
            <Kicker>{meal.slot.toUpperCase()}</Kicker>
            <Badge size="xs" variant="light" color={meal.kind === "cook" ? "terracotta" : meal.kind === "reheat" ? "sage" : "stone"}>
              {meal.kind}
            </Badge>
          </Group>
          <Serif size={20}>{meal.title}</Serif>
          <Text size="xs" c="dimmed">
            {meal.minutes ? `${meal.minutes} min · ` : ""}
            <Text span size="xs" fw={600} c="terracotta.6">{meal.kcal} kcal</Text> · {meal.protein}g protein
            {body ? (open ? " · hide recipe" : " · show recipe") : ""}
          </Text>
        </UnstyledButton>
        <Checkbox
          checked={cooked}
          onChange={() => setCooked(!cooked)}
          color="terracotta"
          label={<Text size="xs" c="dimmed">{cooked ? "cooked" : "cook"}</Text>}
        />
      </Group>
      {meal.note && (
        <Text size="sm" mt={4} c="dimmed">{meal.note}</Text>
      )}
      {body && (
        <Collapse in={open}>
          <Divider my="sm" />
          <Grid gutter="lg">
            <Grid.Col span={5}>
              <Kicker>INGREDIENTS</Kicker>
              <Stack gap={3} mt={6}>
                {body.ingredients.map(([qty, name]) => (
                  <Group key={`${qty}${name}`} gap={8} wrap="nowrap" align="baseline">
                    <Text size="sm" fw={600} w={70} c="terracotta.6" style={{ flexShrink: 0 }}>{qty}</Text>
                    <Text size="sm">{name}</Text>
                  </Group>
                ))}
              </Stack>
            </Grid.Col>
            <Grid.Col span={7}>
              <Kicker>METHOD</Kicker>
              <Stack gap={6} mt={6}>
                {body.steps.map((s, i) => (
                  <Group key={s} gap={8} wrap="nowrap" align="baseline">
                    <Text size="sm" fw={700} c="dimmed" style={{ flexShrink: 0 }}>{i + 1}.</Text>
                    <Text size="sm">{s}</Text>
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
          color="terracotta"
          onClick={() => dash.setFullscreen(!dash.fullscreen)}
        >
          {dash.fullscreen ? "Exit cooking mode" : "Cooking mode"}
        </Button>
      </Group>
      <Stack gap="sm">
        {dash.detail.meals.map((m) => (
          <ExpandableMeal key={`${dash.day}-${m.title}-${dash.fullscreen}`} meal={m} defaultOpen={dash.fullscreen} />
        ))}
      </Stack>
      <div>
        <Kicker>TASKS</Kicker>
        <Stack gap={6} mt={6}>
          {dash.detail.tasks.map((t) => (
            <TaskRow key={t.title} title={t.title} initial={t.done} />
          ))}
          {dash.detail.tasks.length === 0 && <Text size="sm" c="dimmed">Nothing to prep.</Text>}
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
      color="terracotta"
      label={
        <Text size="sm" td={done ? "line-through" : undefined} c={done ? "dimmed" : undefined}>
          {title}
        </Text>
      }
    />
  )
}

// ---------- bottom band: today-forward day strip ----------

const slotColor: Record<string, string> = { cook: "terracotta", reheat: "sage", "no-cook": "stone" }

function DayStrip({ dash }: { dash: Dash }) {
  const [showPast, setShowPast] = useState(false)
  const [nearEdge, setNearEdge] = useState(false)
  const days = mockStripDays.filter((d) => showPast || d.num >= TODAY)
  return (
    <Box
      style={{ position: "relative" }}
      onMouseMove={(e) => setNearEdge(e.clientX - e.currentTarget.getBoundingClientRect().left < 120)}
      onMouseLeave={() => setNearEdge(false)}
    >
      {showPast ? (
        <Button
          size="compact-xs"
          radius="xl"
          variant="default"
          aria-label="Hide past days"
          onClick={() => setShowPast(false)}
          leftSection={<IconChevronRight size={14} />}
          style={{
            position: "absolute",
            left: -12,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 2,
            opacity: nearEdge ? 1 : 0,
            pointerEvents: nearEdge ? "auto" : "none",
            transition: "opacity 120ms ease"
          }}
        >
          Today
        </Button>
      ) : (
        <ActionIcon
          variant="default"
          radius="xl"
          aria-label="Show past days"
          onClick={() => setShowPast(true)}
          style={{
            position: "absolute",
            left: -12,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 2,
            opacity: nearEdge ? 1 : 0,
            pointerEvents: nearEdge ? "auto" : "none",
            transition: "opacity 120ms ease"
          }}
        >
          <IconChevronLeft size={16} />
        </ActionIcon>
      )}
      <Group gap="sm" wrap="nowrap" align="stretch" style={{ overflowX: "auto", scrollbarWidth: "none" }}>
        {days.map((d) => {
          const selected = d.num === dash.day
          return (
            <UnstyledButton
              key={d.num}
              onClick={() => dash.setDay(d.num)}
              aria-label={`Strip: ${d.label}`}
              style={{ flex: "0 0 230px", width: 230 }}
            >
              <Card
                padding="sm"
                radius="lg"
                h="100%"
                style={{
                  borderColor: selected ? vAccent : vBorder,
                  borderWidth: 1.5,
                  opacity: d.cooked ? 0.65 : 1
                }}
              >
                <Group justify="space-between" mb={4} wrap="nowrap">
                  <Group gap={5} wrap="nowrap">
                    {d.num === TODAY && <Box w={5} h={5} style={{ borderRadius: 5, background: vAccent }} />}
                    <Text
                      size="xs"
                      fw={700}
                      c={selected || d.num === TODAY ? "terracotta.6" : "dimmed"}
                      tt="uppercase"
                      style={{ letterSpacing: "0.08em" }}
                    >
                      {d.label}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                    {d.kcal} kcal{d.taskCount > 0 ? ` · ${d.taskCount} tasks` : ""}
                  </Text>
                </Group>
                <Stack gap={2}>
                  {d.meals.map((m) => (
                    <Group key={`${m.slot}${m.title}`} gap={6} wrap="nowrap">
                      <Text size="xs" fw={700} c="dimmed" w={16} style={{ flexShrink: 0 }}>{m.slot}</Text>
                      <Text size="sm" lineClamp={1} td={d.cooked ? "line-through" : undefined} style={{ flex: 1 }}>
                        {m.title}
                      </Text>
                      <Badge size="xs" variant="light" color={slotColor[m.kind]}>{m.kind === "no-cook" ? "no cook" : m.kind}</Badge>
                    </Group>
                  ))}
                </Stack>
                {d.marker && (
                  <Group gap={4} mt={4}>
                    <Box w={5} h={5} style={{ borderRadius: 5, background: vGood }} />
                    <Text size="xs" c="dimmed">{d.marker}</Text>
                  </Group>
                )}
              </Card>
            </UnstyledButton>
          )
        })}
        {[
          ["Sun 26", 26],
          ["Mon 27", 27],
          ["Tue 28", 28],
          ["Wed 29", 29],
          ["Thu 30", 30],
          ["Fri 31", 31]
        ].map(([label]) => (
          <Card
            key={label as string}
            padding="sm"
            radius="lg"
            style={{
              flex: "0 0 230px",
              width: 230,
              borderStyle: "dashed",
              background: "transparent",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center"
            }}
          >
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: "0.08em" }}>
              {label}
            </Text>
            <Text size="sm" c="dimmed">
              Not planned yet
            </Text>
          </Card>
        ))}
      </Group>
    </Box>
  )
}

// ---------- assembly ----------

function Shell({ dash, dayStrip = false }: { dash: Dash; dayStrip?: boolean }) {
  if (dash.fullscreen) {
    return (
      <Box p="xl" style={{ background: "var(--mantine-color-body)", minHeight: "100vh" }}>
        <Box maw={860} mx="auto">
          <ActionPane dash={dash} />
        </Box>
      </Box>
    )
  }
  return (
    <Box
      p="lg"
      style={{
        background: "var(--mantine-color-body)",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        gap: 16
      }}
    >
      <Group justify="space-between" align="baseline">
        <Group gap={10} align="baseline">
          <Serif size={22}>MealOps</Serif>
          <Kicker>WEEK 1 · FREEZER BURN-DOWN, BRAISE BACKBONE</Kicker>
        </Group>
      </Group>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: 16,
          flex: 1,
          minHeight: 0
        }}
      >
        <Card padding="lg" radius="lg" style={{ height: "100%", overflow: "hidden" }}>
          <OpsColumn />
        </Card>
        <Card padding="lg" radius="lg" style={{ height: "100%", overflowY: "auto" }}>
          <ActionPane dash={dash} />
        </Card>
        <Card padding="lg" radius="lg" style={{ height: "100%", overflow: "hidden" }}>
          <TemporalColumn dash={dash} />
        </Card>
      </div>
      {dayStrip && <DayStrip dash={dash} />}
    </Box>
  )
}

/** Round 3 refined layout, bandless. */
export function R3Refined() {
  const dash = useDash()
  return <Shell dash={dash} />
}

/** Round 3 refined layout + the bottom today-forward day strip. */
export function R3WithDayStrip() {
  const dash = useDash()
  return <Shell dash={dash} dayStrip />
}
