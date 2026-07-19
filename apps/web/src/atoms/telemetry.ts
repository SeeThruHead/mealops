import * as WebSdk from "@effect/opentelemetry/WebSdk"
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http"
import { Layer } from "effect"

export const webTelemetryLayer: Layer.Layer<never> = WebSdk.layer(() => ({
  resource: { serviceName: "mealops-web", serviceVersion: "0.1.0" },
  spanProcessor: [
    new BatchSpanProcessor(new OTLPTraceExporter({ url: `${window.location.origin}/otlp` }))
  ]
})) as unknown as Layer.Layer<never>
