---
id: mea-8moe
status: open
deps: []
links: []
created: 2026-07-21T05:23:54Z
type: task
priority: 1
assignee: Shane Keulen
tags: [domain]
---
# MeasurementProfile is optional-plus-optional — make it a union

density?/pieceMassGrams?/tareGrams? are three independent optional fields, so every conversion asks whether the field it needs happens to be present. Shane: 'grams is a typed value, branded, why would it ever be able to be nullable?' The Option refactor (e92c621) made the absence honest and chainable, but the question itself should not exist.

## Design

A profile that can do mass<->volume is a different kind of thing from one that can do pieces->mass. Model the capabilities as a union so convertQuantity dispatches on what the profile CAN do rather than probing fields. Needs an ingredient-data migration, which is why it was split out.

