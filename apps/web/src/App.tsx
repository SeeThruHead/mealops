import { Button, Group, Modal } from "@mantine/core"
import { useEffect, useState } from "react"
import type { Recipe } from "@mealops/domain/entities"
import { makeDateISO, type DateISO } from "@mealops/domain/primitives"
import { AppFrame } from "@mealops/ui"
import {
  CalendarContainer,
  JournalContainer,
  OrdersContainer,
  RecipesContainer,
  RecipeViewer,
  SettingsContainer
} from "./containers/OtherContainers.tsx"
import { PantryContainer } from "./containers/PantryContainer.tsx"
import { TodayContainer } from "./containers/TodayContainer.tsx"
import { rpc, whoAmI } from "./rpc.ts"

export function App() {
  const [active, setActive] = useState("today")
  const [dayDate, setDayDate] = useState<DateISO | null>(null)
  const [userName, setUserName] = useState<string | undefined>(undefined)
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null)

  useEffect(() => {
    whoAmI().then((me) => setUserName(me.name)).catch(() => setUserName(undefined))
  }, [])

  const showRecipe = (recipeId: string) => {
    rpc((c) => c.recipesAll()).then((all) => {
      const found = all.find((r) => (r.id as string) === recipeId)
      if (found) setOpenRecipe(found)
    })
  }

  return (
    <AppFrame
      activeKey={active}
      onNavigate={(key) => {
        setDayDate(null)
        setActive(key)
      }}
      userName={userName}
    >
      {active === "today" && <TodayContainer onOpenRecipe={showRecipe} />}
      {active === "calendar" && dayDate === null && (
        <CalendarContainer onSelectDay={(d) => setDayDate(makeDateISO(d))} />
      )}
      {active === "calendar" && dayDate !== null && (
        <>
          <Group mb="sm">
            <Button variant="subtle" onClick={() => setDayDate(null)}>
              ← Back to calendar
            </Button>
          </Group>
          <TodayContainer onOpenRecipe={showRecipe} date={dayDate} />
        </>
      )}
      {active === "pantry" && <PantryContainer />}
      {active === "recipes" && <RecipesContainer />}
      {active === "orders" && <OrdersContainer />}
      {active === "journal" && <JournalContainer />}
      {active === "settings" && <SettingsContainer />}
      <Modal opened={openRecipe !== null} onClose={() => setOpenRecipe(null)} size="lg">
        {openRecipe && <RecipeViewer recipe={openRecipe} />}
      </Modal>
    </AppFrame>
  )
}
