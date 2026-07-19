---
id: mea-5fdj
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: chore
priority: 3
assignee: Shane Keulen
tags: [code-review, web]
---
# web: reactivity keys for recipes/ingredients atoms; planFor owns fallback

recipesAtom/ingredientsAtom lack reactivity keys (latent staleness). planAtom + forecast.relevantPlan duplicate plan-fallback logic — move to domain rules, planFor uses it, planAtom simplifies.

