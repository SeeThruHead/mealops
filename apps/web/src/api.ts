import type { DaySummary, Plan, PlanFull, Profile, WeightEntry } from "@mealops/domain"

const j = async <T>(res: Response): Promise<T> => {
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res.json() as Promise<T>
}

export const api = {
  profile: () => fetch("/api/profile").then((r) => j<Profile>(r)),
  updateProfile: (patch: Partial<Profile>) =>
    fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch)
    }).then((r) => j<Profile>(r)),
  today: () => fetch("/api/today").then((r) => j<DaySummary>(r)),
  day: (date: string) => fetch(`/api/day/${date}`).then((r) => j<DaySummary>(r)),
  plans: () => fetch("/api/plans").then((r) => j<ReadonlyArray<Plan>>(r)),
  currentPlan: () =>
    fetch("/api/plans/current").then((r) => (r.status === 404 ? null : j<PlanFull>(r))),
  plan: (id: number) => fetch(`/api/plans/${id}`).then((r) => j<PlanFull>(r)),
  setMealEaten: (id: number, eaten: boolean) =>
    fetch(`/api/meals/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eaten })
    }),
  setTaskDone: (id: number, done: boolean) =>
    fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ done })
    }),
  updateOrder: (id: number, patch: { etaDate?: string | null; status?: string }) =>
    fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch)
    }),
  weights: () => fetch("/api/weights").then((r) => j<ReadonlyArray<WeightEntry>>(r)),
  addWeight: (weightLb: number, note = "") =>
    fetch("/api/weights", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ weightLb, note })
    })
}
