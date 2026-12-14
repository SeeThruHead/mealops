---
id: mea-ciml
status: open
deps: []
links: []
created: 2026-07-22T05:09:35Z
type: bug
priority: 3
assignee: Shane Keulen
tags: [domain]
---
# Frozen veg by the bag can't express partial consumption

mixed-veg stock is Pieces (integer bag count). Cooking half a bag can't be represented — Count is integer-only, so 1.5 bags was rejected on 2026-07-22 and stock was left at 2 when reality is ~1.5. Either model bagged goods by mass, or allow fractional Count, or add an 'opened bag' remainder concept.

