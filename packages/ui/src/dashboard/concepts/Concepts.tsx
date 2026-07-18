import { Badge, Box, Card, Checkbox, Divider, Grid, Group, Progress, Stack, Text } from "@mantine/core"
import { useState } from "react"
import {
  mockMacroPlan,
  mockOrders,
  mockPantryStatus,
  mockToday,
  mockUpcoming,
  mockWeekStrip,
  palette as p
} from "./mockData.ts"

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: "0.12em", color: p.inkSoft }}>
    {children}
  </Text>
)

const Serif = ({ children, size = 34 }: { children: string; size?: number }) => (
  <Text style={{ fontFamily: p.serif, fontSize: size, color: p.ink, lineHeight: 1.1 }} fw={600}>
    {children}
  </Text>
)

const Panel = ({ children, pad = "lg" }: { children: React.ReactNode; pad?: string }) => (
  <Card padding={pad} radius="lg" style={{ background: p.card, border: `1px solid ${p.border}` }}>
    {children}
  </Card>
)

function TonightHero() {
  return (
    <Panel>
      <Kicker>TONIGHT</Kicker>
      <Box
        my="sm"
        h={120}
        style={{
          borderRadius: 12,
          background: "linear-gradient(120deg, #E8B08A 0%, #C4532D 60%, #7A2E14 100%)"
        }}
      />
      <Serif size={26}>{mockToday.tonight.title}</Serif>
      <Text size="sm" style={{ color: p.inkSoft }} mt={4}>
        {mockToday.tonight.minutes} min · <span style={{ color: p.accent, fontWeight: 600 }}>{mockToday.tonight.kcal} kcal</span> ·{" "}
        {mockToday.tonight.protein}g protein — {mockToday.tonight.note}
      </Text>
      <Divider my="sm" color={p.border} />
      <Stack gap={8}>
        {mockToday.actions.map((a) => (
          <ActionRow key={a.id} label={a.label} initial={a.done} />
        ))}
        <Text size="sm" style={{ color: p.inkSoft }}>
          Then: {mockToday.dessert}
        </Text>
      </Stack>
    </Panel>
  )
}

function ActionRow({ label, initial }: { label: string; initial: boolean }) {
  const [done, setDone] = useState(initial)
  return (
    <Checkbox
      checked={done}
      onChange={() => setDone(!done)}
      color="orange"
      label={
        <Text size="sm" td={done ? "line-through" : undefined} style={{ color: done ? p.inkSoft : p.ink }}>
          {label}
        </Text>
      }
    />
  )
}

function PantryRail() {
  const tier = (title: string, tone: string, rows: ReadonlyArray<{ name: string; detail: string }>) => (
    <div>
      <Group gap={6} mb={4}>
        <Box w={8} h={8} style={{ borderRadius: 8, background: tone }} />
        <Kicker>{title}</Kicker>
      </Group>
      <Stack gap={2} mb="sm">
        {rows.map((r) => (
          <Group key={r.name} justify="space-between" wrap="nowrap">
            <Text size="sm" style={{ color: p.ink }}>{r.name}</Text>
            <Text size="xs" style={{ color: p.inkSoft }}>{r.detail}</Text>
          </Group>
        ))}
      </Stack>
    </div>
  )
  return (
    <Panel>
      <Kicker>PANTRY STATUS</Kicker>
      <Divider my="xs" color={p.border} />
      {tier("LOW NOW", p.accent, mockPantryStatus.lowNow)}
      {tier("LOW THIS WEEK", p.amber, mockPantryStatus.lowDuringWeek)}
      {tier("LOW AFTER WEEK", p.inkSoft, mockPantryStatus.lowAfterWeek)}
      {tier("EAT ME DOWN", p.sage, mockPantryStatus.eatMeDown)}
    </Panel>
  )
}

function UpcomingRail() {
  return (
    <Stack gap="sm">
      <Panel pad="md">
        <Kicker>COMING UP</Kicker>
        <Stack gap={6} mt={6}>
          {mockUpcoming.map((u) => (
            <Group key={u.day} justify="space-between" wrap="nowrap">
              <Text size="sm" fw={600} style={{ color: p.inkSoft }} w={34}>{u.day}</Text>
              <Text size="sm" style={{ color: p.ink, flex: 1 }}>{u.meal}</Text>
              <Badge size="xs" variant="light" color={u.kind === "reheat" ? "teal" : "orange"}>{u.kind}</Badge>
            </Group>
          ))}
        </Stack>
      </Panel>
      <Panel pad="md">
        <Kicker>ORDERS</Kicker>
        <Stack gap={6} mt={6}>
          {mockOrders.map((o) => (
            <Group key={o.vendor} justify="space-between">
              <Text size="sm" fw={600} style={{ color: p.ink }}>{o.vendor}</Text>
              <Text size="xs" style={{ color: o.tone === "delivery" ? p.accent : p.inkSoft }}>
                {o.status} · {o.items} items
              </Text>
            </Group>
          ))}
        </Stack>
      </Panel>
    </Stack>
  )
}

function MacroStrip() {
  return (
    <Panel pad="md">
      <Group justify="space-between" mb={6}>
        <Kicker>MACRO PLAN</Kicker>
        <Text size="xs" style={{ color: p.inkSoft }}>target {mockMacroPlan.target} kcal</Text>
      </Group>
      <Group gap="md" grow>
        {mockMacroPlan.days.map((d, i) => (
          <div key={i}>
            <Text size="xs" ta="center" style={{ color: p.inkSoft }}>{d.d}</Text>
            <Progress value={(d.kcal / 2000) * 100} color={d.kcal > mockMacroPlan.target * 1.03 ? "yellow" : "orange"} size="sm" />
            <Text size="xs" ta="center" style={{ color: p.ink }}>{d.kcal}</Text>
          </div>
        ))}
      </Group>
    </Panel>
  )
}

const Frame = ({ children }: { children: React.ReactNode }) => (
  <Box p="xl" style={{ background: p.ground, minHeight: "100vh" }}>
    {children}
  </Box>
)

/** Concept A — Mission Control: sacred center column, status rails. */
export function ConceptMissionControl() {
  return (
    <Frame>
      <Kicker>{mockToday.kicker}</Kicker>
      <Serif>{mockToday.dateLabel}</Serif>
      <Grid mt="md" gutter="lg">
        <Grid.Col span={3}><PantryRail /></Grid.Col>
        <Grid.Col span={6}><TonightHero /></Grid.Col>
        <Grid.Col span={3}><UpcomingRail /></Grid.Col>
        <Grid.Col span={12}><MacroStrip /></Grid.Col>
      </Grid>
    </Frame>
  )
}

/** Concept B — Bento Grid: everything tiled, denser scan. */
export function ConceptBentoGrid() {
  return (
    <Frame>
      <Group justify="space-between" align="end">
        <div>
          <Kicker>{mockToday.kicker}</Kicker>
          <Serif>{mockToday.dateLabel}</Serif>
        </div>
      </Group>
      <Grid mt="md" gutter="md">
        <Grid.Col span={5}><TonightHero /></Grid.Col>
        <Grid.Col span={4}>
          <Stack gap="md">
            <Panel pad="md">
              <Kicker>WEEK</Kicker>
              <Group gap={4} mt={6} wrap="nowrap">
                {mockWeekStrip.map((d) => (
                  <Box key={d.day} p={6} style={{ flex: 1, borderRadius: 8, background: d.cooked ? p.ground : "#FFF4EC", border: `1px solid ${p.border}`, opacity: d.cooked ? 0.6 : 1 }}>
                    <Text size="xs" fw={700} style={{ color: p.inkSoft }}>{d.day.split(" ")[0]}</Text>
                    <Text size="xs" lineClamp={2} style={{ color: p.ink }}>{d.meals[0]}</Text>
                  </Box>
                ))}
              </Group>
            </Panel>
            <MacroStrip />
            <Panel pad="md">
              <Kicker>ORDERS</Kicker>
              {mockOrders.map((o) => (
                <Group key={o.vendor} justify="space-between" mt={4}>
                  <Text size="sm" fw={600} style={{ color: p.ink }}>{o.vendor}</Text>
                  <Text size="xs" style={{ color: o.tone === "delivery" ? p.accent : p.inkSoft }}>{o.status}</Text>
                </Group>
              ))}
            </Panel>
          </Stack>
        </Grid.Col>
        <Grid.Col span={3}><PantryRail /></Grid.Col>
      </Grid>
    </Frame>
  )
}

/** Concept C — Ops Board: week timeline leads, detail below. */
export function ConceptOpsBoard() {
  return (
    <Frame>
      <Group justify="space-between" align="end" mb="md">
        <div>
          <Kicker>{mockToday.kicker}</Kicker>
          <Serif>{mockToday.dateLabel}</Serif>
        </div>
      </Group>
      <Panel pad="md">
        <Group gap="xs" wrap="nowrap" align="stretch">
          {mockWeekStrip.map((d) => (
            <Box key={d.day} p="sm" style={{ flex: 1, borderRadius: 10, border: `1px solid ${d.day.startsWith("Wed") ? p.accent : p.border}`, background: d.cooked ? p.ground : p.card, opacity: d.cooked ? 0.65 : 1 }}>
              <Text size="xs" fw={700} style={{ color: d.day.startsWith("Wed") ? p.accent : p.inkSoft }}>{d.day}</Text>
              {d.meals.map((m) => (
                <Text key={m} size="sm" style={{ color: p.ink }} td={d.cooked ? "line-through" : undefined}>{m}</Text>
              ))}
              {d.marker && <Text size="xs" style={{ color: p.inkSoft }}>{d.marker}</Text>}
            </Box>
          ))}
        </Group>
      </Panel>
      <Grid mt="md" gutter="lg">
        <Grid.Col span={4}><PantryRail /></Grid.Col>
        <Grid.Col span={8}><TonightHero /></Grid.Col>
      </Grid>
    </Frame>
  )
}
