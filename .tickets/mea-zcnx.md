---
id: mea-zcnx
status: open
deps: [mea-ku0f, mea-akol, mea-jma9]
links: []
created: 2026-07-16T05:36:48Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-z4c0
---
# Repository interfaces: UserRepo, ProfileRepo, PlanRepo, OrderRepo, WeightRepo (Effect services, typed errors)


## Notes

**2026-07-16T06:58:52Z**

StockRepo interface + in-memory impl started in packages/services/src/repos.ts; formalize/extract remaining repos (PlanRepo, RecipeRepo, JournalRepo, HouseholdRepo) per service needs.
