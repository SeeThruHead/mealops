import { Badge } from "@mantine/core"

export type CookType = "cook" | "reheat" | "no-cook" | "prep"

const config: Record<CookType, { color: string; label: string }> = {
  cook: { color: "orange", label: "Cook" },
  reheat: { color: "teal", label: "Reheat" },
  "no-cook": { color: "gray", label: "No cook" },
  prep: { color: "indigo", label: "Prep" }
}

export interface CookTypeBadgeProps {
  readonly cookType: CookType
}

export function CookTypeBadge({ cookType }: CookTypeBadgeProps) {
  const { color, label } = config[cookType]
  return (
    <Badge color={color} variant="light">
      {label}
    </Badge>
  )
}
