import * as WebSdk from "@effect/opentelemetry/WebSdk"
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http"
import { Layer } from "effect"

/**
 * Browser tracing: spans export to the server's /otlp passthrough (which
 * forwards to the homelab collector). The server only enables the passthrough
 * when MEALOPS_OTLP is set; exports 404 harmlessly otherwise.
 */
export const webTelemetryLayer: Layer.Layer<never> = WebSdk.layer(() => ({
  resource: { serviceName: "mealops-web", serviceVersion: "0.1.0" },
  spanProcessor: [
    new BatchSpanProcessor(new OTLPTraceExporter({ url: `${window.location.origin}/otlp` }))
  ]
})) as unknown as Layer.Layer<never>
