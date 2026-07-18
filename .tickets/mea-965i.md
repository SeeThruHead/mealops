---
id: mea-965i
status: closed
deps: [mea-p911]
links: []
created: 2026-07-18T03:11:39Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-nnbh
---
# otel: server tracing layer + OTLP exporter (homelab collector)

Tracer layer per effect/unstable/observability (or Otlp modules in v4 — check effect-smol). Export OTLP http to homelab (Grafana stack; add Tempo or use Loki-compatible traces target). Env-configurable endpoint; RPC server spans + sql client spans enabled.


## Notes

**2026-07-18T03:35:33Z**

Use @effect/opentelemetry@4.0.0-beta.99: NodeSdk for server (bun-ok), OtelTracer bridge, Resource. See effect-smol packages/opentelemetry/src.

**2026-07-18T03:56:17Z**

Verified live: fake OTLP collector received /v1/traces batch containing named service spans from an RPC call. Homelab: set MEALOPS_OTLP to the collector (Tempo/Alloy) endpoint in compose; note homelab currently has Grafana+Loki+Prom — Tempo (or Alloy) needs adding for trace storage.
