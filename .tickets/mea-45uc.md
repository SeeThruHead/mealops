---
id: mea-45uc
status: in_progress
deps: [mea-y2zp]
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 1
assignee: Shane Keulen
---
# ui/web: vendor-agnostic presentation + vendor management in Settings

DOMAIN-AUDIT.md #1 UI half. Kill tokens.vendor, vendorLabels, vendorIcon literal maps. Icon from AcquisitionMethod kind (Delivery=truck, WalkUp=walking, SelfSourced=home); label always from vendor.name; neutral accent. OrdersBoard chips built from the vendors present in data. Dashboard VENDORS section lists vendor entities w/ method summary. Settings: vendor manager (list, add, rename, change method/lead, remove) via new rpc; HouseholdSettingsForm loses the hardcoded 4-vendor lead grid. Stories + play tests; e2e: add a custom vendor, see it in orders/dashboard.

## Acceptance Criteria

grep finds no voila/butcher/fishmonger literals outside seeds; vendor CRUD e2e green


## Notes

**2026-07-18T17:40:30Z**

Context for fresh sessions: (1) BRIDGE TO REMOVE: apps/web/src/lib.ts vendorKeyOf() maps VendorId -> legacy UI keys; delete it + tokens.vendor + vendorLabels/vendorIcon maps in packages/ui (VendorOrderCard, OrdersBoard, TodayView use them). (2) vendorsAtom exists in queries.ts (reactivity key 'vendors'); rpc has vendorsAll/vendorSave/vendorRemove. (3) AcquisitionMethod icons: Delivery=IconTruck, WalkUp=IconWalk, SelfSourced=IconHome. (4) Settings lost the household vendor-lead grid on purpose — replace with a vendor manager (list/add/rename/method+lead edit/remove) using swatchless clean rows. (5) e2e nav clicks must be scoped: page.getByRole('navigation').getByRole('button',...). (6) Dev server workflow: pnpm --filter web build, kill 8484, MEALOPS_DB=mealops-dev.db PORT=8484 bun run apps/server/src/main.ts.
