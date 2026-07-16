---
id: mea-fhli
status: closed
deps: []
links: []
created: 2026-07-16T05:36:47Z
type: epic
priority: 2
assignee: Shane Keulen
---
# Domain model: Effect Schema + branded types

packages/domain rewritten with effect Schema. Branded primitives: Email, UserId, PlanId, MealId, RecipeId, Grams, Kcal, ProteinG, DateISO, WeekStart, Lb, BodyFatPct. Entities: User, Profile, Targets, Recipe, Ingredient, Meal, Plan, VendorOrder, KitchenTask, WeightEntry. Business rules as pure functions with typed errors readable by a layman.

