import { Badge, Card, Checkbox, Group, Stack, Text, Tooltip } from "@mantine/core"
import { IconAlarm, IconChefHat, IconCut, IconShoppingCart } from "@tabler/icons-react"
import type { ReactNode } from "react"

export type TaskKind = "prep" | "cook" | "order" | "reminder"

const kindConfig: Record<TaskKind, { color: string; icon: ReactNode; label: string }> = {
  prep: { color: "amber", icon: <IconCut size={16} stroke={1.7} />, label: "Prep" },
  cook: { color: "terracotta", icon: <IconChefHat size={16} stroke={1.7} />, label: "Cook" },
  order: { color: "sage", icon: <IconShoppingCart size={16} stroke={1.7} />, label: "Order" },
  reminder: { color: "stone", icon: <IconAlarm size={16} stroke={1.7} />, label: "Reminder" }
}

export interface KitchenTask {
  readonly id: string
  readonly title: string
  readonly kind: TaskKind
  readonly details?: string
  readonly done: boolean
  /** Present when this task is blocked by an unfinished upstream task (prep chain). */
  readonly blockedBy?: string
}

export interface TaskChecklistProps {
  readonly tasks: ReadonlyArray<KitchenTask>
  readonly onToggle: (taskId: string) => void
}

export function TaskChecklist({ tasks, onToggle }: TaskChecklistProps) {
  if (tasks.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="sm">
        No kitchen tasks. Enjoy the day off.
      </Text>
    )
  }
  return (
    <Stack gap="xs">
      {tasks.map((task) => {
        const { color, icon, label } = kindConfig[task.kind]
        const blocked = task.blockedBy !== undefined && !task.done
        const checkbox = (
          <Checkbox
            size="md"
            checked={task.done}
            disabled={blocked}
            onChange={() => onToggle(task.id)}
            label={
              <Group gap="xs" wrap="nowrap">
                <Text span aria-hidden display="inline-flex">
                  {icon}
                </Text>
                <Text fw={500} td={task.done ? "line-through" : undefined}>
                  {task.title}
                </Text>
                <Badge size="sm" color={color}>
                  {label}
                </Badge>
                {blocked && (
                  <Badge size="sm" color="red" variant="outline">
                    blocked
                  </Badge>
                )}
              </Group>
            }
          />
        )
        return (
          <Card key={task.id} py="xs">
            {blocked ? (
              <Tooltip label={`Do first: ${task.blockedBy}`}>
                <div>{checkbox}</div>
              </Tooltip>
            ) : (
              checkbox
            )}
            {task.details && (
              <Text size="sm" c="dimmed" ml={36}>
                {task.details}
              </Text>
            )}
          </Card>
        )
      })}
    </Stack>
  )
}

export interface KitchenScheduleProps {
  /** Day label, e.g. "Today" or "Sunday Jul 20". */
  readonly dayLabel: string
  readonly tasks: ReadonlyArray<KitchenTask>
  readonly onToggle: (taskId: string) => void
}

export function KitchenSchedule({ dayLabel, tasks, onToggle }: KitchenScheduleProps) {
  const done = tasks.filter((t) => t.done).length
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={700}>{dayLabel}</Text>
        <Text size="sm" c="dimmed">
          {done}/{tasks.length} done
        </Text>
      </Group>
      <TaskChecklist tasks={tasks} onToggle={onToggle} />
    </Stack>
  )
}
