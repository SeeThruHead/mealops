---
id: mea-45uc
status: open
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

