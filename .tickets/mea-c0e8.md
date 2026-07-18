---
id: mea-c0e8
status: closed
deps: [mea-1xg9]
links: []
created: 2026-07-18T03:05:52Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-3x2b
---
# atom: query atoms per read model (plan, recipes, pantry, journal, guidance, household, me)

One atom per read model with Result<A,E> states; relevantPlan fallback logic moves into the plan atom. Containers subscribe via useAtomValue; all useEffect fetching deleted.

