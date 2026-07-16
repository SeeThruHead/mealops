import { Badge } from "@mantine/core"
import { tokens } from "../theme.ts"

export type CookType = keyof typeof tokens.cookType

const labels: Record<CookType, string> = {
  cook: "Cook",
  reheat: "Reheat",
  "no-cook": "No cook",
  prep: "Prep"
}

export interface CookTypeBadgeProps {
  readonly cookType: CookType
}

export function CookTypeBadge({ cookType }: CookTypeBadgeProps) {
  return <Badge color={tokens.cookType[cookType]}>{labels[cookType]}</Badge>
}
