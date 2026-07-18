---
id: mea-flh9
status: open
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

