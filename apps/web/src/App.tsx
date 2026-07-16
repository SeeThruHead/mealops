import { Text } from "@mantine/core"
import { useEffect, useState } from "react"
import { AppFrame } from "@mealops/ui"
import { rpc, whoAmI } from "./rpc.ts"

/**
 * Container shell. Screen containers land with the containers ticket;
 * this proves the frame + RPC client wiring end to end.
 */
export function App() {
  const [active, setActive] = useState("today")
  const [userName, setUserName] = useState<string | undefined>(undefined)
  const [planCount, setPlanCount] = useState<number | null>(null)

  useEffect(() => {
    whoAmI().then((me) => setUserName(me.name)).catch(() => setUserName(undefined))
    rpc((client) => client.planAll())
      .then((plans) => setPlanCount(plans.length))
      .catch(() => setPlanCount(null))
  }, [])

  return (
    <AppFrame activeKey={active} onNavigate={setActive} userName={userName}>
      <Text>
        Page: {active} · plans in system: {planCount ?? "…"}
      </Text>
    </AppFrame>
  )
}
