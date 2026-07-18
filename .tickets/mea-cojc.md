---
id: mea-cojc
status: closed
deps: [mea-965i]
links: []
created: 2026-07-18T03:11:39Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-nnbh
---
# otel: browser instrumentation + trace propagation through RPC

RPC requests already carry traceId/spanId fields — wire client-side tracer so UI actions start spans that propagate into server spans (single trace per user action). Verify parentage in Tempo/Grafana.


## Notes

**2026-07-18T03:35:33Z**

WebSdk from @effect/opentelemetry for the browser side.

**2026-07-18T04:00:07Z**

PROVEN: collector received spans from both service.name=mealops-web and mealops, with 7 traces containing spans from BOTH services — one user click = one trace, browser through RPC to services.
