// OpenTelemetry SDK for the Node.js server: traces (Next.js spans + ours), metrics and logs, all over
// OTLP. Configured from the standard environment variables:
//   OTEL_EXPORTER_OTLP_ENDPOINT   collector or vendor endpoint, e.g. http://otel-collector:4318
//   OTEL_EXPORTER_OTLP_HEADERS    e.g. Authorization=Basic … for Grafana Cloud
//   OTEL_SERVICE_NAME, OTEL_RESOURCE_ATTRIBUTES (deployment.environment.name, service.version)
//   OTEL_METRIC_EXPORT_INTERVAL   ms between metric exports (default 15000 here)
import { NodeSDK } from "@opentelemetry/sdk-node";

process.env.OTEL_SERVICE_NAME ??= "adebietlab";
process.env.OTEL_TRACES_EXPORTER ??= "otlp";
process.env.OTEL_METRICS_EXPORTER ??= "otlp";
process.env.OTEL_LOGS_EXPORTER ??= "otlp";
process.env.OTEL_METRIC_EXPORT_INTERVAL ??= "15000";

const sdk = new NodeSDK();
sdk.start();

// Flush what is buffered when the container stops.
process.once("SIGTERM", () => void sdk.shutdown().finally(() => process.exit(0)));
