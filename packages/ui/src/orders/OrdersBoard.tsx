import { Badge, Box, Chip, Collapse, Grid, Group, Stack, Text, UnstyledButton } from "@mantine/core"
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react"
import { useState } from "react"
import { VendorOrderCard, type VendorOrderCardProps } from "./VendorOrderCard.tsx"
import { EmptyState } from "../frame/AppFrame.tsx"
import type { VendorKey } from "../theme.ts"

export type BoardOrder = VendorOrderCardProps & { readonly id: string }

export interface OrdersBoardProps {
  readonly orders: ReadonlyArray<BoardOrder>
}

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" c="stone.5" style={{ letterSpacing: "0.12em" }}>
    {children}
  </Text>
)

/**
 * Orders as a lifecycle board: the next actionable order is the hero,
 * upcoming orders stack beside it, arrived orders collapse into history.
 * Vendor filter chips narrow everything.
 */
export function OrdersBoard({ orders }: OrdersBoardProps) {
  const [vendorFilter, setVendorFilter] = useState<VendorKey | "all">("all")
  const [historyOpen, setHistoryOpen] = useState(false)

  const filtered =
    vendorFilter === "all" ? orders : orders.filter((o) => o.vendor === vendorFilter)
  const active = [...filtered]
    .filter((o) => o.status !== "arrived")
    .sort((a, b) => (a.orderByDate < b.orderByDate ? -1 : 1))
  const history = filtered.filter((o) => o.status === "arrived")
  const [hero, ...upcoming] = active

  const vendors = [...new Set(orders.map((o) => o.vendor))]

  return (
    <Stack gap="lg">
      <Group gap="xs">
        <Chip checked={vendorFilter === "all"} onChange={() => setVendorFilter("all")} size="sm" color="terracotta">
          All
        </Chip>
        {vendors.map((v) => (
          <Chip
            key={v}
            checked={vendorFilter === v}
            onChange={() => setVendorFilter(vendorFilter === v ? "all" : v)}
            size="sm"
            color="terracotta"
          >
            {v === "voila" ? "Voilà" : v.charAt(0).toUpperCase() + v.slice(1)}
          </Chip>
        ))}
      </Group>

      {active.length === 0 ? (
        <EmptyState title="Nothing to order" hint="The pantry covers the plan. Enjoy it." />
      ) : (
        <Grid gutter="lg">
          <Grid.Col span={{ base: 12, md: upcoming.length > 0 ? 7 : 12 }}>
            <Kicker>NEXT UP</Kicker>
            <Box mt={6}>
              <VendorOrderCard {...hero} />
            </Box>
          </Grid.Col>
          {upcoming.length > 0 && (
            <Grid.Col span={{ base: 12, md: 5 }}>
              <Kicker>AFTER THAT</Kicker>
              <Stack mt={6} gap="sm">
                {upcoming.map(({ id, ...order }) => (
                  <VendorOrderCard key={id} {...order} />
                ))}
              </Stack>
            </Grid.Col>
          )}
        </Grid>
      )}

      {history.length > 0 && (
        <div>
          <UnstyledButton onClick={() => setHistoryOpen((o) => !o)} aria-label="Toggle order history">
            <Group gap={6}>
              {historyOpen ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
              <Kicker>ARRIVED</Kicker>
              <Badge size="sm" color="sage" variant="light">
                {history.length}
              </Badge>
            </Group>
          </UnstyledButton>
          <Collapse in={historyOpen}>
            <Stack mt="sm" gap="sm" style={{ opacity: 0.75 }}>
              {history.map(({ id, ...order }) => (
                <VendorOrderCard key={id} {...order} />
              ))}
            </Stack>
          </Collapse>
        </div>
      )}
    </Stack>
  )
}
