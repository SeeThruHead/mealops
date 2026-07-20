import { ActionIcon, Badge, Box, Button, Card, Checkbox, Collapse, Divider, Grid, Group, Menu, Progress, Stack, Text, UnstyledButton } from "@mantine/core"
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react"
import { useState } from "react"
import { depletionDetail, type DepletionItem } from "../pantry/PantryStatusPanel.tsx"

const vAccent = "var(--mantine-color-terracotta-5)"
const vGood = "var(--mantine-color-sage-6)"
const vWarn = "var(--mantine-color-amber-6)"
const vBorder = "var(--mantine-color-default-border)"

export interface DashMealVM {
  readonly id: string
  readonly slot: string
  readonly kind: "cook" | "reheat" | "no-cook" | "prep"
  readonly title: string
  readonly kcal?: number
  readonly proteinG?: number
  readonly minutes?: number
  readonly summary?: string
  readonly cooked: boolean
  readonly recipe?: {
    readonly ingredients: ReadonlyArray<{ readonly quantity: string; readonly name: string; readonly note?: string }>
    readonly steps: ReadonlyArray<string>
  }
}

export interface DashMakeVM {
  readonly id: string
  readonly title: string
  readonly batches: number
  readonly done: boolean
  readonly recipe?: DashMealVM["recipe"]
}

export interface DashTaskVM {
  readonly id: string
  readonly title: string
  readonly details?: string
  readonly done: boolean
}

export interface DashDayVM {
  readonly date: string
  readonly heading: string
  readonly theme?: string
  readonly meals: ReadonlyArray<DashMealVM>
  readonly makes: ReadonlyArray<DashMakeVM>
  readonly tasks: ReadonlyArray<DashTaskVM>
}

export interface DashMonthVM {
  readonly label: string

  readonly firstWeekday: number
  readonly daysInMonth: number

  readonly dateOf: (day: number) => string
  readonly flags: Readonly<Record<string, { readonly planned?: boolean; readonly marker?: boolean; readonly cooked?: boolean }>>
}

export interface DashStripDayVM {
  readonly date: string
  readonly label: string
  readonly meals: ReadonlyArray<{ readonly slot: string; readonly title: string; readonly kind: DashMealVM["kind"] }>
  readonly kcal?: number
  readonly taskCount: number
  readonly marker?: string
  readonly allCooked: boolean
  readonly unplanned?: boolean
}

export interface DashOrderItemVM {
  readonly name: string
  readonly quantity: string
}

export interface DashOrderVM {
  readonly id: string
  readonly when: string
  readonly vendor: string
  readonly status: string
  readonly detail: string
  readonly items: ReadonlyArray<DashOrderItemVM>
  readonly urgent?: boolean
}

export interface DashRecipeVM {
  readonly name: string
  readonly meta: string
  readonly when?: string
}

export interface DashOpsVM {
  readonly forecast: ReadonlyArray<DepletionItem>
  readonly onHand: ReadonlyArray<{ readonly name: string; readonly detail: string }>
  readonly targets?: { readonly kcal: number; readonly proteinG: number }

  readonly weekBars: ReadonlyArray<{ readonly day: string; readonly kcal: number }>
  readonly vendors: ReadonlyArray<{ readonly name: string; readonly lead: string }>
  readonly guidance?: string
}

export interface DashboardProps {
  readonly today: string
  readonly weekLabel: string
  readonly ops: DashOpsVM
  readonly days: ReadonlyArray<DashDayVM>
  readonly month: DashMonthVM
  readonly strip: ReadonlyArray<DashStripDayVM>
  readonly orders: ReadonlyArray<DashOrderVM>
  readonly recipesIndex: ReadonlyArray<DashRecipeVM>
  readonly onCookMeal?: (mealId: string) => void
  readonly onRemoveMeal?: (mealId: string) => void
  readonly onMakeItem?: (makeId: string) => void
  readonly onToggleTask?: (taskId: string) => void
}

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

function MonthCalendar({ month, today, selected, onSelect }: {
  month: DashMonthVM
  today: string
  selected: string
  onSelect: (date: string) => void
}) {
  const cells: Array<number | null> = [
    ...Array.from({ length: month.firstWeekday }, () => null),
    ...Array.from({ length: month.daysInMonth }, (_, i) => i + 1)
  ]
  return (
    <div>
      <Group justify="space-between" mb={6}>
        <Serif size={20}>{month.label}</Serif>
      </Group>
      <Grid columns={7} gutter={4}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Grid.Col span={1} key={`${d}${i}`}>
            <Text size="xs" ta="center" c="dimmed">{d}</Text>
          </Grid.Col>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <Grid.Col span={1} key={i}><div /></Grid.Col>
          const date = month.dateOf(d)
          const f = month.flags[date] ?? {}
          const isSelected = date === selected
          const isToday = date === today
          return (
            <Grid.Col span={1} key={i}>
              <UnstyledButton
                onClick={() => onSelect(date)}
                aria-label={`View ${date}`}
                style={{
                  width: "100%",
                  borderRadius: 8,
                  padding: "4px 0",
                  textAlign: "center",
                  border: isSelected
                    ? `1.5px solid ${vAccent}`
                    : isToday
                      ? `1.5px dashed ${vAccent}`
                      : "1.5px solid transparent",
                  background: f.planned ? "light-dark(var(--mantine-color-terracotta-0), color-mix(in srgb, var(--mantine-color-terracotta-9) 45%, transparent))" : "transparent",
                  opacity: f.cooked ? 0.55 : 1
                }}
              >
                <Text size="sm" c={isSelected || isToday ? "terracotta.6" : undefined} fw={isSelected ? 700 : 400}>
                  {d}
                </Text>
                <Group gap={2} justify="center" mih={6}>
                  {f.planned && <Box w={4} h={4} style={{ borderRadius: 4, background: vAccent }} />}
                  {f.marker && <Box w={4} h={4} style={{ borderRadius: 4, background: vGood }} />}
                </Group>
              </UnstyledButton>
            </Grid.Col>
          )
        })}
      </Grid>
    </div>
  )
}

function OrderRow({ order }: { order: DashOrderVM }) {
  const [open, setOpen] = useState(false)
  const shown = open ? order.items : order.items.slice(0, 6)
  const hidden = order.items.length - shown.length
  return (
    <Group wrap="nowrap" align="baseline">
      <Text size="xs" fw={700} w={56} c="dimmed" style={{ flexShrink: 0 }}>{order.when}</Text>
      <div style={{ flex: 1 }}>
        <Group gap={6}>
          <Text size="sm" fw={600}>{order.vendor}</Text>
          <Badge size="xs" variant="light" color={order.urgent ? "terracotta" : "stone"}>{order.status}</Badge>
        </Group>
        <Text size="xs" c="dimmed">{order.detail}</Text>
        <Stack gap={1} mt={2}>
          {shown.map((it) => (
            <Group key={it.name} justify="space-between" wrap="nowrap">
              <Text size="xs">{it.name}</Text>
              <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                {it.quantity}
              </Text>
            </Group>
          ))}
          {hidden > 0 && (
            <UnstyledButton onClick={() => setOpen(true)} aria-label={`Show all items: ${order.vendor}`}>
              <Text size="xs" c="terracotta.6">show all {order.items.length} items</Text>
            </UnstyledButton>
          )}
          {open && order.items.length > 6 && (
            <UnstyledButton onClick={() => setOpen(false)} aria-label={`Show fewer items: ${order.vendor}`}>
              <Text size="xs" c="dimmed">show fewer</Text>
            </UnstyledButton>
          )}
        </Stack>
      </div>
    </Group>
  )
}

function OrderRows({ orders }: { orders: ReadonlyArray<DashOrderVM> }) {
  if (orders.length === 0) {
    return <Text size="sm" c="dimmed" mt={4}>Nothing on order.</Text>
  }
  return (
    <Stack gap={8} mt={4}>
      {orders.map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
    </Stack>
  )
}

function TemporalPane({ month, today, selected, onSelect, orders, recipesIndex }: {
  month: DashMonthVM
  today: string
  selected: string
  onSelect: (date: string) => void
  orders: ReadonlyArray<DashOrderVM>
  recipesIndex: ReadonlyArray<DashRecipeVM>
}) {
  const [focus, setFocus] = useState<Focus>("calendar")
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
            variant={focus === key ? "light" : "subtle"}
            color={focus === key ? "terracotta" : "stone"}
            onClick={() => setFocus(key)}
          >
            {label}
          </Button>
        ))}
      </Group>
      {focus === "calendar" && (
        <>
          <MonthCalendar month={month} today={today} selected={selected} onSelect={onSelect} />
          <Divider />
          <div>
            <Kicker>ORDERS NEXT</Kicker>
            <OrderRows orders={orders} />
          </div>
        </>
      )}
      {focus === "orders" && (
        <div>
          <Kicker>ORDER TIMELINE</Kicker>
          <OrderRows orders={orders} />
        </div>
      )}
      {focus === "recipes" && (
        <div>
          <Kicker>THIS WEEK'S RECIPES</Kicker>
          <Stack gap={8} mt={4}>
            {recipesIndex.map((r) => (
              <Group key={r.name} wrap="nowrap" gap={10} justify="space-between">
                <div>
                  <Text size="sm" fw={600}>{r.name}</Text>
                  <Text size="xs" c="dimmed">{r.meta}</Text>
                </div>
                {r.when && <Text size="xs" fw={600} c="terracotta.6" style={{ whiteSpace: "nowrap" }}>{r.when}</Text>}
              </Group>
            ))}
          </Stack>
        </div>
      )}
    </Stack>
  )
}

const TIER_META = [
  { key: "low-now", title: "LOW NOW", tone: "var(--mantine-color-red-6)" },
  { key: "low-during-week", title: "RUNS OUT THIS WEEK", tone: vWarn },
  { key: "low-after-week", title: "LOW AFTER THE WEEK", tone: "var(--mantine-color-stone-5)" }
] as const

function OpsPane({ ops }: { ops: DashOpsVM }) {
  const targets = ops.targets
  return (
    <Stack gap="md">
      <div>
        <Kicker>PANTRY</Kicker>
        <Box mt={6}>
          {TIER_META.map((tier) => {
            const lines = ops.forecast.filter((f) => f.tier === tier.key)
            if (lines.length === 0) return null
            const shown = lines.slice(0, 5)
            return (
              <div key={tier.key}>
                <Group gap={6} mb={2}>
                  <Box w={7} h={7} style={{ borderRadius: 7, background: tier.tone }} />
                  <Kicker>{tier.title}</Kicker>
                </Group>
                <Stack gap={2} mb={8}>
                  {shown.map((l) => (
                    <Group key={l.ingredientId} justify="space-between" wrap="nowrap">
                      <Text size="sm">{l.name}</Text>
                      <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                        {depletionDetail(l)}
                      </Text>
                    </Group>
                  ))}
                  {lines.length > shown.length && (
                    <Text size="xs" c="dimmed">+{lines.length - shown.length} more in Pantry</Text>
                  )}
                </Stack>
              </div>
            )
          })}
          {ops.forecast.length === 0 && (
            <Text size="sm" c="dimmed">Pantry covers the week.</Text>
          )}
          {ops.onHand.length > 0 && (
            <div>
              <Group gap={6} mb={2}>
                <Box w={7} h={7} style={{ borderRadius: 7, background: vGood }} />
                <Kicker>PROTEIN ON HAND</Kicker>
              </Group>
              <Stack gap={2}>
                {ops.onHand.slice(0, 4).map((l) => (
                  <Group key={l.name} justify="space-between" wrap="nowrap">
                    <Text size="sm">{l.name}</Text>
                    <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>{l.detail}</Text>
                  </Group>
                ))}
                {ops.onHand.length > 4 && (
                  <Text size="xs" c="dimmed">+{ops.onHand.length - 4} more in Pantry</Text>
                )}
              </Stack>
            </div>
          )}
        </Box>
      </div>
      <Divider />
      {targets && (
        <div>
          <Kicker>TARGETS</Kicker>
          <Group gap="lg" mt={2}>
            <div>
              <Serif size={22}>{String(targets.kcal)}</Serif>
              <Text size="xs" c="dimmed">kcal / day</Text>
            </div>
            <div>
              <Serif size={22}>{`${targets.proteinG}g`}</Serif>
              <Text size="xs" c="dimmed">protein / day</Text>
            </div>
          </Group>
        </div>
      )}
      {ops.weekBars.length > 0 && targets && (
        <div>
          <Kicker>PLANNED KCAL VS TARGET</Kicker>
          <Group gap="xs" grow mt={4}>
            {ops.weekBars.map((b, i) => (
              <Stack key={i} gap={2} align="stretch">
                <Progress
                  value={Math.min(120, (b.kcal / targets.kcal) * 100)}
                  color={b.kcal > targets.kcal * 1.05 ? "amber" : "terracotta"}
                  size="xs"
                  aria-label={`${b.day}: ${b.kcal} kcal`}
                />
                <Text size="xs" c="dimmed" ta="center" lh={1}>{b.day}</Text>
              </Stack>
            ))}
          </Group>
          <Text size="xs" c="dimmed" mt={4}>
            planned avg {Math.round(ops.weekBars.reduce((s2, b) => s2 + b.kcal, 0) / ops.weekBars.length)} kcal · target {targets.kcal}
          </Text>
        </div>
      )}
      {ops.vendors.length > 0 && (
        <div>
          <Kicker>VENDORS</Kicker>
          <Stack gap={0} mt={2}>
            {ops.vendors.map((v) => (
              <Group key={v.name} justify="space-between">
                <Text size="sm">{v.name}</Text>
                <Text size="xs" c="dimmed">{v.lead}</Text>
              </Group>
            ))}
          </Stack>
        </div>
      )}
      {ops.guidance && (
        <div>
          <Kicker>STANDING GUIDANCE</Kicker>
          <Text size="sm" mt={2} fs="italic" lineClamp={3}>
            “{ops.guidance}”
          </Text>
        </div>
      )}
    </Stack>
  )
}

function IngredientLine({ line }: { line: { readonly quantity: string; readonly name: string; readonly note?: string } }) {
  return (
    <Text size="sm">
      <Text span size="sm" fw={600} c="terracotta.6">{line.quantity}</Text>
      {"  "}
      {line.name}
      {line.note && <Text span size="sm" c="dimmed"> — {line.note}</Text>}
    </Text>
  )
}

function MethodList({ steps }: { steps: ReadonlyArray<string> }) {
  return (
    <div>
      <Kicker>METHOD</Kicker>
      <Stack gap={6} mt={6}>
        {steps.map((s, i) => (
          <Group key={s} gap={8} wrap="nowrap" align="baseline">
            <Text size="sm" fw={700} c="dimmed" style={{ flexShrink: 0 }}>{i + 1}.</Text>
            <Text size="sm">{s}</Text>
          </Group>
        ))}
      </Stack>
    </div>
  )
}

const kindColor = (kind: DashMealVM["kind"]) =>
  kind === "cook" ? "terracotta" : kind === "reheat" ? "sage" : kind === "prep" ? "amber" : "stone"

function MealCardRow({ meal, defaultOpen, wide = false, onCook, onRemove }: {
  meal: DashMealVM
  defaultOpen: boolean

  wide?: boolean
  onCook?: () => void
  onRemove?: () => void
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <Card padding="md" radius="lg">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <UnstyledButton
          onClick={() => meal.recipe && setOpen(!open)}
          aria-label={`Toggle recipe: ${meal.title}`}
          style={{ flex: 1 }}
        >
          <Group gap={8} align="baseline">
            <Kicker>{meal.slot.toUpperCase()}</Kicker>
            <Badge size="xs" variant="light" color={kindColor(meal.kind)}>
              {meal.kind === "no-cook" ? "no cook" : meal.kind}
            </Badge>
          </Group>
          <Serif size={20}>{meal.title}</Serif>
          <Text size="xs" c="dimmed">
            {meal.minutes ? `${meal.minutes} min · ` : ""}
            {meal.kcal !== undefined && (
              <Text span size="xs" fw={600} c="terracotta.6">{meal.kcal} kcal</Text>
            )}
            {meal.proteinG !== undefined ? ` · ${meal.proteinG}g protein` : ""}
            {meal.recipe ? (open ? " · hide recipe" : " · show recipe") : ""}
          </Text>
        </UnstyledButton>
        <Group gap={4} wrap="nowrap" align="center">
          <Checkbox
            checked={meal.cooked}
            disabled={meal.cooked || onCook === undefined}
            onChange={() => onCook?.()}
            color="terracotta"
            aria-label={`Cook: ${meal.title}`}
            label={<Text size="xs" c="dimmed">{meal.cooked ? "cooked" : "cook"}</Text>}
          />
          {onRemove && !meal.cooked && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Remove: ${meal.title}`}>
                  <IconX size={14} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item color="red" onClick={onRemove}>
                  Remove from plan
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Group>
      {meal.summary && (
        <Text size="sm" mt={4} c="dimmed">{meal.summary}</Text>
      )}
      {meal.recipe && (
        <Collapse in={open}>
          <Divider my="sm" />
          {wide ? (
            <Grid gutter="lg" data-recipe-layout="columns">
              <Grid.Col span={5}>
                <Kicker>INGREDIENTS</Kicker>
                <Stack gap={3} mt={6}>
                  {meal.recipe.ingredients.map((i) => (
                    <IngredientLine key={`${i.quantity}${i.name}`} line={i} />
                  ))}
                </Stack>
              </Grid.Col>
              <Grid.Col span={7}>
                <MethodList steps={meal.recipe.steps} />
              </Grid.Col>
            </Grid>
          ) : (
            <Stack gap="sm" data-recipe-layout="stacked">
              <div>
                <Kicker>INGREDIENTS</Kicker>
                <Stack gap={3} mt={6}>
                  {meal.recipe.ingredients.map((i) => (
                    <IngredientLine key={`${i.quantity}${i.name}`} line={i} />
                  ))}
                </Stack>
              </div>
              <MethodList steps={meal.recipe.steps} />
            </Stack>
          )}
        </Collapse>
      )}
    </Card>
  )
}

type DayTimelineItem =
  | { readonly _tag: "meal"; readonly meal: DashMealVM }
  | { readonly _tag: "make"; readonly make: DashMakeVM }
  | { readonly _tag: "task"; readonly task: DashTaskVM }

const isAction = (meal: DashMealVM): boolean => meal.kind !== "no-cook"

const dayTimeline = (day: DashDayVM): ReadonlyArray<DayTimelineItem> => {
  const actions = day.meals.filter(isAction)
  return [
    ...actions.map((meal): DayTimelineItem => ({ _tag: "meal", meal })),
    ...day.makes.map((make): DayTimelineItem => ({ _tag: "make", make })),
    ...day.tasks.map((task): DayTimelineItem => ({ _tag: "task", task }))
  ]
}

function MakeRow({ make, onMake }: { make: DashMakeVM; onMake?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Card padding="md" radius="lg">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <UnstyledButton
          onClick={() => make.recipe && setOpen(!open)}
          aria-label={`Toggle recipe: ${make.title}`}
          style={{ flex: 1 }}
        >
          <Group gap={8} align="baseline">
            <Kicker>MAKE</Kicker>
            <Badge size="xs" variant="light" color="sage">
              {make.batches > 1 ? `${make.batches} batches` : "1 batch"}
            </Badge>
          </Group>
          <Serif size={20}>{make.title}</Serif>
          {make.recipe && (
            <Text size="xs" c="dimmed">{open ? "hide recipe" : "show recipe"}</Text>
          )}
        </UnstyledButton>
        <Checkbox
          checked={make.done}
          disabled={make.done || onMake === undefined}
          onChange={() => onMake?.()}
          color="terracotta"
          aria-label={`Make: ${make.title}`}
          label={<Text size="xs" c="dimmed">{make.done ? "made" : "make"}</Text>}
        />
      </Group>
      {make.recipe && (
        <Collapse in={open}>
          <Divider my="sm" />
          <Stack gap="sm">
            <div>
              <Kicker>INGREDIENTS</Kicker>
              <Stack gap={3} mt={6}>
                {make.recipe.ingredients.map((i) => (
                  <IngredientLine key={`${i.quantity}${i.name}`} line={i} />
                ))}
              </Stack>
            </div>
            <MethodList steps={make.recipe.steps} />
          </Stack>
        </Collapse>
      )}
    </Card>
  )
}

function TaskRow({ task, onToggle }: { task: DashTaskVM; onToggle?: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <Card padding="md" radius="lg">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <UnstyledButton
          onClick={() => task.details && setOpen(!open)}
          aria-label={`Toggle notes: ${task.title}`}
          style={{ flex: 1 }}
        >
          <Group gap={8} align="baseline">
            <Kicker>PREP</Kicker>
            <Badge size="xs" variant="light" color="amber">task</Badge>
          </Group>
          <Serif size={20}>{task.title}</Serif>
          {task.details && (
            <Text size="xs" c="dimmed">{open ? "hide notes" : "show notes"}</Text>
          )}
        </UnstyledButton>
        <Checkbox
          checked={task.done}
          disabled={task.done || onToggle === undefined}
          onChange={() => onToggle?.()}
          color="terracotta"
          aria-label={`Done: ${task.title}`}
          label={<Text size="xs" c="dimmed">{task.done ? "done" : "do"}</Text>}
        />
      </Group>
      {task.details && (
        <Collapse in={open}>
          <Divider my="sm" />
          <Text size="sm" c="dimmed">{task.details}</Text>
        </Collapse>
      )}
    </Card>
  )
}

function MenuRow({ meal, onRemove }: { meal: DashMealVM; onRemove?: () => void }) {
  return (
    <Group gap={8} wrap="nowrap" justify="space-between">
      <Text size="sm" c="dimmed" td={meal.cooked ? "line-through" : undefined} style={{ minWidth: 0 }}>
        <Text span size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.08em" }}>
          {meal.slot}
        </Text>
        {"  "}
        {meal.title}
        {meal.kcal !== undefined ? ` · ${meal.kcal} kcal` : ""}
      </Text>
      {onRemove && !meal.cooked && (
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" size="sm" aria-label={`Remove: ${meal.title}`}>
              <IconX size={14} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item color="red" onClick={onRemove}>
              Remove from plan
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      )}
    </Group>
  )
}

function ActionPane({ day, cooking, nextPlanned, onJumpToPlanned, onToggleCooking, onCookMeal, onRemoveMeal, onMakeItem, onToggleTask }: {
  day: DashDayVM
  cooking: boolean
  nextPlanned?: DashDayVM
  onJumpToPlanned?: (date: string) => void
  onToggleCooking: () => void
  onCookMeal?: (mealId: string) => void
  onRemoveMeal?: (mealId: string) => void
  onMakeItem?: (makeId: string) => void
  onToggleTask?: (taskId: string) => void
}) {
  return (
    <Stack gap="md">
      <Group justify="space-between" align="baseline" wrap="nowrap">
        <div style={{ minWidth: 0, flex: 1 }}>
          {day.theme && (
            <Text size="xs" fw={700} tt="uppercase" c="dimmed" lineClamp={1} style={{ letterSpacing: "0.12em" }}>
              {day.theme}
            </Text>
          )}
          <Serif size={26}>{day.heading}</Serif>
        </div>
        <Button
          size="xs"
          variant={cooking ? "filled" : "light"}
          color="terracotta"
          style={{ flexShrink: 0 }}
          onClick={onToggleCooking}
        >
          {cooking ? "Exit cooking mode" : "Cooking mode"}
        </Button>
      </Group>
      {day.meals.length === 0 && day.tasks.length === 0 && day.makes.length === 0 && (
        <Stack gap="sm" align="flex-start">
          <Text size="sm" c="dimmed">Nothing planned for this day.</Text>
          {nextPlanned && onJumpToPlanned && (
            <Button variant="light" color="terracotta" size="xs" onClick={() => onJumpToPlanned(nextPlanned.date)}>
              Next planned: {nextPlanned.heading} →
            </Button>
          )}
        </Stack>
      )}
      <Stack gap="sm">
        {dayTimeline(day).map((item) =>
          item._tag === "meal" ? (
            <MealCardRow
              key={`${item.meal.id}-${cooking}`}
              meal={item.meal}
              defaultOpen={cooking}
              wide={cooking}
              onCook={onCookMeal && !item.meal.cooked ? () => onCookMeal(item.meal.id) : undefined}
              onRemove={onRemoveMeal && !item.meal.cooked ? () => onRemoveMeal(item.meal.id) : undefined}
            />
          ) : item._tag === "make" ? (
            <MakeRow
              key={item.make.id}
              make={item.make}
              onMake={onMakeItem && !item.make.done ? () => onMakeItem(item.make.id) : undefined}
            />
          ) : (
            <TaskRow
              key={item.task.id}
              task={item.task}
              onToggle={onToggleTask && !item.task.done ? () => onToggleTask(item.task.id) : undefined}
            />
          )
        )}
      </Stack>
      {day.meals.some((m) => !isAction(m)) && (
        <div>
          <Kicker>ON THE MENU</Kicker>
          <Stack gap={4} mt={6}>
            {day.meals.filter((m) => !isAction(m)).map((m) => (
              <MenuRow
                key={m.id}
                meal={m}
                onRemove={onRemoveMeal && !m.cooked ? () => onRemoveMeal(m.id) : undefined}
              />
            ))}
          </Stack>
        </div>
      )}
    </Stack>
  )
}

function DayStrip({ strip, today, selected, onSelect }: {
  strip: ReadonlyArray<DashStripDayVM>
  today: string
  selected: string
  onSelect: (date: string) => void
}) {
  const [showPast, setShowPast] = useState(false)
  const [nearEdge, setNearEdge] = useState(false)
  const days = strip.filter((d) => showPast || d.date >= today)
  const toggleStyle = {
    position: "absolute" as const,
    left: -12,
    top: "50%",
    transform: "translateY(-50%)",
    zIndex: 2,
    opacity: nearEdge ? 1 : 0,
    pointerEvents: nearEdge ? ("auto" as const) : ("none" as const),
    transition: "opacity 120ms ease"
  }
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
          style={toggleStyle}
        >
          Today
        </Button>
      ) : (
        <ActionIcon variant="default" radius="xl" aria-label="Show past days" onClick={() => setShowPast(true)} style={toggleStyle}>
          <IconChevronLeft size={16} />
        </ActionIcon>
      )}
      <Group gap="sm" wrap="nowrap" align="stretch" style={{ overflowX: "auto", scrollbarWidth: "none" }}>
        {days.map((d) => {
          const isSelected = d.date === selected
          if (d.unplanned) {
            return (
              <Card
                key={d.date}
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
                <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: "0.08em" }}>{d.label}</Text>
                <Text size="sm" c="dimmed">Not planned yet</Text>
              </Card>
            )
          }
          return (
            <UnstyledButton
              key={d.date}
              onClick={() => onSelect(d.date)}
              aria-label={`Strip: ${d.label}`}
              style={{ flex: "0 0 230px", width: 230 }}
            >
              <Card
                padding="sm"
                radius="lg"
                h="100%"
                style={{
                  borderColor: isSelected ? vAccent : vBorder,
                  borderWidth: 1.5,
                  opacity: d.allCooked ? 0.65 : 1
                }}
              >
                <Group justify="space-between" mb={4} wrap="nowrap">
                  <Group gap={5} wrap="nowrap">
                    {d.date === today && <Box w={5} h={5} style={{ borderRadius: 5, background: vAccent }} />}
                    <Text
                      size="xs"
                      fw={700}
                      c={isSelected || d.date === today ? "terracotta.6" : "dimmed"}
                      tt="uppercase"
                      style={{ letterSpacing: "0.08em" }}
                    >
                      {d.label}
                    </Text>
                  </Group>
                  <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                    {d.kcal !== undefined ? `${d.kcal} kcal` : ""}
                    {d.taskCount > 0 ? ` · ${d.taskCount} tasks` : ""}
                  </Text>
                </Group>
                <Stack gap={2}>
                  {d.meals.map((m) => (
                    <Group key={`${m.slot}${m.title}`} gap={6} wrap="nowrap">
                      <Text size="xs" fw={700} c="dimmed" w={18} style={{ flexShrink: 0 }}>{m.slot}</Text>
                      <Text size="sm" lineClamp={1} td={d.allCooked ? "line-through" : undefined} style={{ flex: 1 }}>
                        {m.title}
                      </Text>
                      <Badge size="xs" variant="light" color={kindColor(m.kind)}>
                        {m.kind === "no-cook" ? "no cook" : m.kind}
                      </Badge>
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
      </Group>
    </Box>
  )
}

const emptyDay = (date: string, hasPlan: boolean): DashDayVM => ({
  date,
  heading: hasPlan
    ? new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
    : "No active plan",
  meals: [],
  makes: [],
  tasks: []
})

export function Dashboard(props: DashboardProps) {
  const [selected, setSelected] = useState(props.today)
  const [cooking, setCooking] = useState(false)
  const day = props.days.find((d) => d.date === selected) ?? emptyDay(selected, props.days.length > 0)
  const nextPlanned =
    day.meals.length === 0
      ? [...props.days].sort((a, b) => (a.date < b.date ? -1 : 1)).find((d) => d.date > selected && d.meals.length > 0)
      : undefined

  const action = (
    <ActionPane
      day={day}
      cooking={cooking}
      nextPlanned={nextPlanned}
      onJumpToPlanned={setSelected}
      onToggleCooking={() => setCooking(!cooking)}
      onCookMeal={props.onCookMeal}
      onRemoveMeal={props.onRemoveMeal}
      onMakeItem={props.onMakeItem}
      onToggleTask={props.onToggleTask}
    />
  )

  if (cooking) {
    return (
      <Box p="xl" style={{ background: "var(--mantine-color-body)", minHeight: "100vh" }}>
        <Box maw={860} mx="auto">
          {action}
        </Box>
      </Box>
    )
  }

  return (
    <Box
      style={{
        height: "calc(100vh - 96px)",
        display: "flex",
        flexDirection: "column",
        gap: 16
      }}
    >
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
          <OpsPane ops={props.ops} />
        </Card>
        <Card padding="lg" radius="lg" style={{ height: "100%", overflowY: "auto" }}>
          {action}
        </Card>
        <Card padding="lg" radius="lg" style={{ height: "100%", overflow: "hidden" }}>
          <TemporalPane
            month={props.month}
            today={props.today}
            selected={selected}
            onSelect={setSelected}
            orders={props.orders}
            recipesIndex={props.recipesIndex}
          />
        </Card>
      </div>
      <DayStrip strip={props.strip} today={props.today} selected={selected} onSelect={setSelected} />
    </Box>
  )
}
