---
id: mea-flh9
status: in_progress
deps: []
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 2
assignee: Shane Keulen
---
# domain: event-shaped states — CookState, TaskState, OrderState unions

DOMAIN-AUDIT.md #3+#4. PlannedMeal.cooked:Boolean -> state: Union(Planned | Cooked{on DateISO}) — cookMeal already has the date, stop discarding it. PrepTask.done -> Union(Open | Done). VendorOrder {status, eta?} -> state: Union(Proposed | Placed{eta optionalKey} | Arrived{on DateISO}) with orderBy common — proposed-with-eta and arrived-without-date unrepresentable. Ripples: rules.ts (readyTasks etc), kitchen/planning/procurement, containers, UI badges, seeds, e2e.

## Acceptance Criteria

no cooked/done booleans in domain; order eta illegal states gone; full moon :check green


## Notes

**2026-07-18T17:40:30Z**

Context: kitchen.cookMeal(planId, mealId, cookedOn) already receives the date — store it in Cooked{on}. UI reads meal.cooked in DashboardContainer/TodayContainer/OtherContainers + strip allCooked; rules.ts readyTasks/blockedTasks read t.done; procurement markPlaced sets status+eta, recordArrival sets status. Persistence is doc-JSON — old docs need a migration (json rewrite like 0010) mapping cooked:true->state Cooked{on: date unknown, use the meal date}, done:true->Done, order status+eta->state union. Seeds set cooked:false/done:false/status:'proposed'.
