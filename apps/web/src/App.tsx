import { Modal } from "@mantine/core"
import { useEffect, useState } from "react"
import type { Recipe } from "@mealops/domain/entities"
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
    <AppFrame activeKey={active} onNavigate={setActive} userName={userName}>
      {active === "today" && <TodayContainer onOpenRecipe={showRecipe} />}
      {active === "calendar" && <CalendarContainer />}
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
