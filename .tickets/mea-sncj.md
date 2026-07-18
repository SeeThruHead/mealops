---
id: mea-sncj
status: closed
deps: []
links: []
created: 2026-07-18T03:11:39Z
type: bug
priority: 1
assignee: Shane Keulen
---
# bug: calendar day cells not navigable + order/prep markers not clickable

Clicking a day should navigate to a Day view = the Today composition rendered for that date (review any day of the week). Order markers should open the order; prep markers the task. Wire onSelectDay through App navigation with a date param.


## Notes

**2026-07-18T03:24:12Z**

Day-cell nav shipped (calendar → day board → back). Marker-level deep links (order/task) deferred to the calendar rebuild ticket per design gate.
