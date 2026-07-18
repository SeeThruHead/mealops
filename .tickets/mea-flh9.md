---
id: mea-flh9
status: closed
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

**2026-07-18T17:56:31Z**

DONE. CookState(Planned|Cooked{on}), TaskState(Open|Done), OrderState(Proposed|Placed{eta optionalKey}|Arrived{on}) in entities.ts; OrderStatus literal deleted. recordArrival + rpc orderArrived gained a date param (containers pass today(); AGENT.md updated). Migration 0011_event_states rewrites plan docs in TS — the migration runner now accepts Effect-based migrations (rewritePlanDocs helper) alongside SQL strings; arrival dates for pre-existing arrived orders were backfilled from eta ?? orderBy (best available truth). UI components unchanged (flat presentational props); containers map via new lib.ts helpers orderEta/orderStatusKey. Verified: full moon :check green (domain 35, services 25, ui 65, persistence 16, e2e 12), dev server restarted, migration ran against live mealops-dev.db (NOTE: migrations run lazily on first RPC, not at boot), dashboard screenshot clean. DB backup at /private/tmp/mealops-dev.db.bak-pre-0011. Gotcha: a stray bun proc (rpc-server experiment) also existed; real dev server runs from repo root with MEALOPS_DB=mealops-dev.db.
