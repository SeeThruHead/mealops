import { Modal } from "@mantine/core"
import { useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { Recipe } from "@mealops/domain/entities"
import { AppFrame } from "@mealops/ui"
import {
  JournalContainer,
  OrdersContainer,
  RecipesContainer,
  RecipeViewer,
  SettingsContainer
} from "./containers/OtherContainers.tsx"
import { DashboardContainer } from "./containers/DashboardContainer.tsx"
import { PantryContainer } from "./containers/PantryContainer.tsx"
import { meAtom, valueOrNull } from "./atoms/queries.ts"

export function App() {
  const [active, setActive] = useState("dashboard")
  const userName = valueOrNull(useAtomValue(meAtom))?.name
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null)

  return (
    <AppFrame activeKey={active} onNavigate={setActive} userName={userName}>
      {active === "dashboard" && <DashboardContainer />}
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
