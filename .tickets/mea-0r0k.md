---
id: mea-0r0k
status: closed
deps: []
links: []
created: 2026-07-18T03:11:39Z
type: bug
priority: 1
assignee: Shane Keulen
---
# bug: orders/today render raw ingredient ids (i-oats) instead of names

OrdersContainer + TodayContainer pass item.ingredientId as the display name and empty quantity strings. Resolve via ingredientsAll (or embed names server-side in order items). Everywhere an ingredientId would be shown, show the ingredient name.

