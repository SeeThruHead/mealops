---
id: mea-klyi
status: closed
deps: []
links: []
created: 2026-07-20T00:12:01Z
type: task
priority: 2
assignee: Shane Keulen
---
# measurement: services use earned conversions in consumption/forecast/orders

convertQuantity(q, target, profile) exists in domain; wire it into consumeForCook, depletion forecast, and ordersPropose so a recipe's '2 tbsp soy' nets against mass-tracked soy stock via measured density. Mismatch without calibration still reports, never coerces. See design/MEASUREMENT.md.

