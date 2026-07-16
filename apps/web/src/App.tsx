import { AppShell, NavLink, Title } from "@mantine/core"
import { Link, Route, Routes, useLocation } from "react-router-dom"
import { OrdersPage } from "./pages/Orders.tsx"
import { PlanPage } from "./pages/Plan.tsx"
import { SettingsPage } from "./pages/Settings.tsx"
import { TodayPage } from "./pages/Today.tsx"
import { WeightsPage } from "./pages/Weights.tsx"

const links = [
  { to: "/", label: "Today" },
  { to: "/plan", label: "Week Plan" },
  { to: "/orders", label: "Orders" },
  { to: "/weights", label: "Weigh-ins" },
  { to: "/settings", label: "Settings" }
]

export function App() {
  const location = useLocation()
  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 200, breakpoint: "sm" }} padding="md">
      <AppShell.Header p="sm">
        <Title order={3}>🍳 MealOps</Title>
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        {links.map((l) => (
          <NavLink
            key={l.to}
            component={Link}
            to={l.to}
            label={l.label}
            active={location.pathname === l.to}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/weights" element={<WeightsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </AppShell.Main>
    </AppShell>
  )
}
