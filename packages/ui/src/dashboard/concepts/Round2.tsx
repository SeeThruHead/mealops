import { Badge, Box, Card, Checkbox, Divider, Grid, Group, Progress, Stack, Text, UnstyledButton } from "@mantine/core"
import { useState } from "react"
import { heroGradient } from "../../recipes/heroGradient.ts"
import {
  mockConfig,
  mockDays,
  mockMacroPlan,
  mockMonth,
  mockOrdersTimeline,
  mockPantryStatus,
  mockRecipeIndex,
  palette as p,
  type MockDayDetail
} from "./mockData.ts"

/**
 * Round 2 — the 3-column contract:
 *   LEFT  = ops: configuration + current state (pantry tiers, targets, household)
 *   MIDDLE= action area: the viewed day in full detail (meals, tasks, orders)
 *   RIGHT = temporal: month calendar drives the middle pane; focus lenses for
 *           orders / recipes
 * Five variants explore chrome, density, and optional full-width bands.
 */

const Kicker = ({ children, color = p.inkSoft }: { children: string; color?: string }) => (
  <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: "0.12em", color }}>
    {children}
  </Text>
)

const Serif = ({ children, size = 30, color = p.ink }: { children: string; size?: number; color?: string }) => (
  <Text style={{ fontFamily: p.serif, fontSize: size, color, lineHeight: 1.12 }} fw={600}>
    {children}
  </Text>
)

// ---------- shared state ----------

type Focus = "calendar" | "orders" | "recipes"

const useDash = () => {
  const [day, setDay] = useState(22)
  const [focus, setFocus] = useState<Focus>("calendar")
  const detail: MockDayDetail = mockDays[day] ?? mockDays[22]
  return { day, setDay, focus, setFocus, detail }
}

// ---------- right column: temporal ----------

function MonthCalendar({
  selected,
  onSelect,
  accent = p.accent
}: {
  selected: number
  onSelect: (d: number) => void
  accent?: string
}) {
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
                  border: d === selected ? `1.5px solid ${accent}` : "1.5px solid transparent",
                  background: mockMonth.planned[d] ? "#FFF7F0" : "transparent",
                  opacity: d <= mockMonth.cookedThrough && mockMonth.planned[d] ? 0.55 : 1
                }}
              >
                <Text size="sm" style={{ color: d === selected ? accent : p.ink }} fw={d === selected ? 700 : 400}>
                  {d}
                </Text>
                <Group gap={2} justify="center" mih={6}>
                  {mockMonth.planned[d] && <Box w={4} h={4} style={{ borderRadius: 4, background: accent }} />}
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

function FocusTabs({ focus, setFocus }: { focus: Focus; setFocus: (f: Focus) => void }) {
  const tabs: ReadonlyArray<[Focus, string]> = [
    ["calendar", "Calendar"],
    ["orders", "Orders"],
    ["recipes", "Recipes"]
  ]
  return (
    <Group gap={6}>
      {tabs.map(([key, label]) => (
        <UnstyledButton
          key={key}
          onClick={() => setFocus(key)}
          style={{
            padding: "4px 12px",
            borderRadius: 999,
            border: `1px solid ${focus === key ? p.accent : p.border}`,
            background: focus === key ? "#FFF3EA" : "transparent"
          }}
        >
          <Text size="xs" fw={600} style={{ color: focus === key ? p.accent : p.inkSoft }}>
            {label}
          </Text>
        </UnstyledButton>
      ))}
    </Group>
  )
}

function OrdersLens() {
  return (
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
  )
}

function RecipesLens() {
  return (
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
  )
}

function TemporalColumn({ dash }: { dash: ReturnType<typeof useDash> }) {
  return (
    <Stack gap="md" h="100%">
      <FocusTabs focus={dash.focus} setFocus={dash.setFocus} />
      {dash.focus === "calendar" && <MonthCalendar selected={dash.day} onSelect={dash.setDay} />}
      {dash.focus === "orders" && (
        <div>
          <Kicker>ORDER TIMELINE</Kicker>
          <OrdersLens />
        </div>
      )}
      {dash.focus === "recipes" && (
        <div>
          <Kicker>THIS WEEK'S RECIPES</Kicker>
          <RecipesLens />
        </div>
      )}
      {dash.focus === "calendar" && (
        <>
          <Divider color={p.border} />
          <div>
            <Kicker>NEXT UP</Kicker>
            <OrdersLens />
          </div>
        </>
      )}
    </Stack>
  )
}

// ---------- left column: ops / config / current state ----------

function PantryTiers({ compact = false }: { compact?: boolean }) {
  const tier = (title: string, tone: string, rows: ReadonlyArray<{ name: string; detail: string }>) => (
    <div key={title}>
      <Group gap={6} mb={2}>
        <Box w={7} h={7} style={{ borderRadius: 7, background: tone }} />
        <Kicker>{title}</Kicker>
      </Group>
      <Stack gap={compact ? 0 : 2} mb={compact ? 6 : 10}>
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
    <div>
      {tier("LOW NOW", p.accent, mockPantryStatus.lowNow)}
      {tier("LOW THIS WEEK", p.amber, mockPantryStatus.lowDuringWeek)}
      {tier("LOW AFTER WEEK", p.inkSoft, mockPantryStatus.lowAfterWeek)}
      {tier("EAT ME DOWN", p.sage, mockPantryStatus.eatMeDown)}
    </div>
  )
}

function ConfigBlock() {
  return (
    <Stack gap={10}>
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

function OpsColumn({ compact = false }: { compact?: boolean }) {
  return (
    <Stack gap="md" h="100%">
      <div>
        <Kicker>PANTRY</Kicker>
        <Box mt={6}>
          <PantryTiers compact={compact} />
        </Box>
      </div>
      <Divider color={p.border} />
      <ConfigBlock />
    </Stack>
  )
}

// ---------- middle column: the action area ----------

function MealRow({ meal, hero = false }: { meal: MockDayDetail["meals"][number]; hero?: boolean }) {
  const [cooked, setCooked] = useState(meal.cooked)
  return (
    <div>
      {hero && <Box h={110} mb={8} style={{ borderRadius: 12, background: heroGradient(meal.title) }} />}
      <Group justify="space-between" wrap="nowrap" align="baseline">
        <div>
          <Group gap={8} align="baseline">
            <Kicker>{meal.slot.toUpperCase()}</Kicker>
            <Badge size="xs" variant="light" color={meal.kind === "cook" ? "orange" : meal.kind === "reheat" ? "teal" : "gray"}>
              {meal.kind}
            </Badge>
          </Group>
          <Serif size={hero ? 24 : 18}>{meal.title}</Serif>
          <Text size="xs" style={{ color: p.inkSoft }}>
            {meal.minutes ? `${meal.minutes} min · ` : ""}
            <span style={{ color: p.accent, fontWeight: 600 }}>{meal.kcal} kcal</span> · {meal.protein}g protein
          </Text>
          {meal.note && (
            <Text size="sm" mt={2} style={{ color: p.inkSoft }}>{meal.note}</Text>
          )}
        </div>
        <Checkbox
          checked={cooked}
          onChange={() => setCooked(!cooked)}
          color="orange"
          label={<Text size="xs" style={{ color: p.inkSoft }}>{cooked ? "cooked" : "cook"}</Text>}
        />
      </Group>
    </div>
  )
}

function ActionColumn({ detail, heroMeals = false }: { detail: MockDayDetail; heroMeals?: boolean }) {
  const dinnerIdx = detail.meals.findIndex((m) => m.slot === "Dinner")
  return (
    <Stack gap="md" h="100%">
      <div>
        <Kicker>{detail.theme.toUpperCase()}</Kicker>
        <Serif size={26}>{detail.label}</Serif>
      </div>
      <Stack gap="sm">
        {detail.meals.map((m, i) => (
          <MealRow key={m.title} meal={m} hero={heroMeals && i === dinnerIdx} />
        ))}
      </Stack>
      <Divider color={p.border} />
      <div>
        <Kicker>TASKS</Kicker>
        <Stack gap={6} mt={6}>
          {detail.tasks.map((t) => (
            <TaskRow key={t.title} title={t.title} initial={t.done} />
          ))}
          {detail.tasks.length === 0 && <Text size="sm" style={{ color: p.inkSoft }}>Nothing to prep.</Text>}
        </Stack>
      </div>
      {detail.orders.length > 0 && (
        <div>
          <Kicker>ORDERS TODAY</Kicker>
          <Stack gap={4} mt={6}>
            {detail.orders.map((o) => (
              <Group key={o.vendor} gap={8}>
                <Badge size="sm" color="orange" variant="filled">{o.vendor}</Badge>
                <Text size="sm" style={{ color: p.ink }}>{o.what}</Text>
              </Group>
            ))}
          </Stack>
        </div>
      )}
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

// ---------- bands ----------

function MacroBand() {
  return (
    <Group gap="md" grow>
      {mockMacroPlan.days.map((d, i) => (
        <div key={i}>
          <Text size="xs" ta="center" style={{ color: p.inkSoft }}>{d.d}</Text>
          <Progress value={(d.kcal / 2000) * 100} color="orange" size="sm" />
          <Text size="xs" ta="center" style={{ color: p.ink }}>{d.kcal}</Text>
        </div>
      ))}
    </Group>
  )
}

function PrepChainBand() {
  const steps = ["Butcher chicken", "Carcass → stock", "Stock → braise", "Braise → rigatoni · tacos"]
  return (
    <Group gap={0} wrap="nowrap">
      {steps.map((s, i) => (
        <Group key={s} gap={0} wrap="nowrap" style={{ flex: 1 }}>
          <Box px="sm" py={6} style={{ borderRadius: 999, border: `1px solid ${i < 2 ? p.sage : p.border}`, background: i < 2 ? "#F0F4EF" : p.card }}>
            <Text size="xs" fw={600} style={{ color: i < 2 ? p.sage : p.ink, whiteSpace: "nowrap" }}>{s}</Text>
          </Box>
          {i < steps.length - 1 && <Box h={1} style={{ flex: 1, background: p.border }} />}
        </Group>
      ))}
    </Group>
  )
}

function OrderPipelineBand() {
  return (
    <Group gap="xl">
      {mockOrdersTimeline.map((o) => (
        <Group key={`${o.when}${o.vendor}`} gap={8} wrap="nowrap">
          <Badge size="sm" variant={o.status === "arriving" ? "filled" : "light"} color={o.status === "arriving" ? "orange" : "gray"}>
            {o.when}
          </Badge>
          <Text size="sm" fw={600} style={{ color: p.ink }}>{o.vendor}</Text>
          <Text size="xs" style={{ color: p.inkSoft }}>{o.detail}</Text>
        </Group>
      ))}
    </Group>
  )
}

function JournalTickerBand() {
  const notes = [
    "Tue: BP 128/82 after fish dinner",
    "Mon: braise banked ×3, freezer at 60%",
    "Sun: whole chicken 2.1 kg — carcass bagged"
  ]
  return (
    <Group gap="xl" wrap="nowrap" style={{ overflow: "hidden" }}>
      <Kicker>JOURNAL</Kicker>
      {notes.map((n) => (
        <Text key={n} size="sm" style={{ color: p.inkSoft, whiteSpace: "nowrap" }}>{n}</Text>
      ))}
    </Group>
  )
}

// ---------- chrome helpers ----------

const Page = ({ children, bg = p.ground }: { children: React.ReactNode; bg?: string }) => (
  <Box p="lg" style={{ background: bg, minHeight: "100vh" }}>
    {children}
  </Box>
)

const Panel = ({ children, tint = p.card }: { children: React.ReactNode; tint?: string }) => (
  <Card padding="lg" radius="lg" h="100%" style={{ background: tint, border: `1px solid ${p.border}` }}>
    {children}
  </Card>
)

const Header = ({ right }: { right?: React.ReactNode }) => (
  <Group justify="space-between" align="baseline" mb="md">
    <Group gap={10} align="baseline">
      <Serif size={22}>MealOps</Serif>
      <Kicker>WEEK 1 · FREEZER BURN-DOWN, BRAISE BACKBONE</Kicker>
    </Group>
    {right}
  </Group>
)

// ---------- the five variants ----------

/** V1 — Ledger: three clean card columns, no bands. The baseline. */
export function R2Ledger() {
  const dash = useDash()
  return (
    <Page>
      <Header />
      <Grid gutter="lg" align="stretch">
        <Grid.Col span={4}><Panel><OpsColumn /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel><ActionColumn detail={dash.detail} /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel><TemporalColumn dash={dash} /></Panel></Grid.Col>
      </Grid>
    </Page>
  )
}

/** V2 — Atelier: hairline columns on the ground, top band carries macro week. */
export function R2Atelier() {
  const dash = useDash()
  const col = { borderLeft: `1px solid ${p.border}`, paddingLeft: 24 }
  return (
    <Page>
      <Header />
      <Card padding="md" radius="lg" mb="lg" style={{ background: p.card, border: `1px solid ${p.border}` }}>
        <Group justify="space-between" mb={4}>
          <Kicker>THE WEEK AT TARGET</Kicker>
          <Text size="xs" style={{ color: p.inkSoft }}>1800 kcal · 140g protein</Text>
        </Group>
        <MacroBand />
      </Card>
      <Grid gutter={0}>
        <Grid.Col span={4} pr={24}><OpsColumn /></Grid.Col>
        <Grid.Col span={4} style={col}><ActionColumn detail={dash.detail} /></Grid.Col>
        <Grid.Col span={4} style={col}><TemporalColumn dash={dash} /></Grid.Col>
      </Grid>
    </Page>
  )
}

/** V3 — Broadsheet: serif masthead, ruled columns, prep chain along the bottom. */
export function R2Broadsheet() {
  const dash = useDash()
  const col = { borderLeft: `1px solid ${p.ink}22`, paddingLeft: 24 }
  return (
    <Page bg="#FBF8F3">
      <Box mb="md" pb="sm" style={{ borderBottom: `2px solid ${p.ink}` }}>
        <Group justify="space-between" align="baseline">
          <Text style={{ fontFamily: p.serif, fontSize: 40, color: p.ink }} fw={700}>The Kitchen Ledger</Text>
          <Kicker>WEEK 1 OF THE BURN-DOWN · BRAISE AS BACKBONE</Kicker>
        </Group>
      </Box>
      <Grid gutter={0}>
        <Grid.Col span={4} pr={24}><OpsColumn /></Grid.Col>
        <Grid.Col span={4} style={col}><ActionColumn detail={dash.detail} heroMeals /></Grid.Col>
        <Grid.Col span={4} style={col}><TemporalColumn dash={dash} /></Grid.Col>
      </Grid>
      <Box mt="lg" pt="md" style={{ borderTop: `1px solid ${p.ink}22` }}>
        <Kicker>THE PREP CHAIN</Kicker>
        <Box mt={8}><PrepChainBand /></Box>
      </Box>
    </Page>
  )
}

/** V4 — Console: dense ops feel, tinted rails, order pipeline across the top. */
export function R2Console() {
  const dash = useDash()
  return (
    <Page>
      <Header />
      <Card padding="sm" radius="md" mb="md" style={{ background: p.card, border: `1px solid ${p.border}` }}>
        <OrderPipelineBand />
      </Card>
      <Grid gutter="md" align="stretch">
        <Grid.Col span={4}><Panel tint="#F6F1E9"><OpsColumn compact /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel><ActionColumn detail={dash.detail} /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel tint="#F6F1E9"><TemporalColumn dash={dash} /></Panel></Grid.Col>
      </Grid>
    </Page>
  )
}

/** V5 — Gallery: image-forward action column, journal ticker along the bottom. */
export function R2Gallery() {
  const dash = useDash()
  return (
    <Page>
      <Header />
      <Grid gutter="lg" align="stretch">
        <Grid.Col span={4}><Panel><OpsColumn /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel><ActionColumn detail={dash.detail} heroMeals /></Panel></Grid.Col>
        <Grid.Col span={4}><Panel><TemporalColumn dash={dash} /></Panel></Grid.Col>
      </Grid>
      <Card padding="sm" radius="md" mt="lg" style={{ background: p.card, border: `1px solid ${p.border}` }}>
        <JournalTickerBand />
      </Card>
    </Page>
  )
}
