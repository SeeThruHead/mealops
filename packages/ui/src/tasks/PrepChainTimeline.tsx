import { Badge, Group, Text, Timeline } from "@mantine/core"

export type PrepStepStatus = "done" | "ready" | "blocked"

export interface PrepChainStep {
  readonly id: string
  readonly title: string
  /** Day label, e.g. "Sun", "Mon". */
  readonly day: string
  readonly status: PrepStepStatus
  readonly details?: string
  /** What this step produces into the pantry, e.g. "carcass", "1.5L stock". */
  readonly produces?: string
}

export interface PrepChainTimelineProps {
  /** Chain name, e.g. "Sunday roast → stock → braise". */
  readonly name: string
  readonly steps: ReadonlyArray<PrepChainStep>
}

const statusConfig: Record<PrepStepStatus, { color: string; label: string }> = {
  done: { color: "teal", label: "done" },
  ready: { color: "blue", label: "ready" },
  blocked: { color: "gray", label: "waiting" }
}

export function PrepChainTimeline({ name, steps }: PrepChainTimelineProps) {
  const active = steps.findLastIndex((s) => s.status === "done")
  return (
    <div>
      <Text fw={700} mb="sm">
        {name}
      </Text>
      <Timeline active={active} bulletSize={22} lineWidth={2}>
        {steps.map((step) => {
          const { color, label } = statusConfig[step.status]
          return (
            <Timeline.Item
              key={step.id}
              title={
                <Group gap="xs">
                  <Text fw={600} span>
                    {step.title}
                  </Text>
                  <Badge size="xs" variant="outline" color="gray">
                    {step.day}
                  </Badge>
                  <Badge size="xs" color={color}>
                    {label}
                  </Badge>
                </Group>
              }
              color={step.status === "done" ? "teal" : step.status === "ready" ? "blue" : "gray"}
              lineVariant={step.status === "blocked" ? "dashed" : "solid"}
            >
              {step.details && (
                <Text size="sm" c="dimmed">
                  {step.details}
                </Text>
              )}
              {step.produces && (
                <Text size="xs" c="teal.7">
                  → produces {step.produces}
                </Text>
              )}
            </Timeline.Item>
          )
        })}
      </Timeline>
    </div>
  )
}
