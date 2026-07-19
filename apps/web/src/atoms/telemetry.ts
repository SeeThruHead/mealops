import * as WebSdk from "@effect/opentelemetry/WebSdk"
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http"

export const webTelemetryLayer = WebSdk.layer(() => ({
  resource: { serviceName: "mealops-web", serviceVersion: "0.1.0" },
  spanProcessor: [
    new BatchSpanProcessor(new OTLPTraceExporter({ url: `${window.location.origin}/otlp` }))
  ]
}))
