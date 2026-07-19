import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http"
import * as NodeSdk from "@effect/opentelemetry/NodeSdk"
import { Layer } from "effect"

const endpoint = process.env.MEALOPS_OTLP

export const telemetryLayer: Layer.Layer<never> = endpoint
  ? (NodeSdk.layer(() => ({
      resource: { serviceName: "mealops", serviceVersion: "0.1.0" },
      spanProcessor: [new BatchSpanProcessor(new OTLPTraceExporter({ url: endpoint }))]
    })) as unknown as Layer.Layer<never>)
  : Layer.empty
