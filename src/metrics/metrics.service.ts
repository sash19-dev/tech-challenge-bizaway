import { Injectable, OnModuleInit } from "@nestjs/common";
import { Counter, Histogram, collectDefaultMetrics } from "prom-client";

@Injectable()
export class MetricsService implements OnModuleInit {
  private readonly httpRequestDuration: Histogram<string>;
  private readonly httpRequestTotal: Counter<string>;
  private readonly httpErrorsTotal: Counter<string>;

  constructor() {
    // HTTP Request Duration Histogram
    this.httpRequestDuration = new Histogram({
      name: "http_request_duration_seconds",
      help: "Duration of HTTP requests in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
    });

    // HTTP Request Total Counter
    this.httpRequestTotal = new Counter({
      name: "http_requests_total",
      help: "Total number of HTTP requests",
      labelNames: ["method", "route", "status_code"],
    });

    // HTTP Errors Total Counter
    this.httpErrorsTotal = new Counter({
      name: "http_errors_total",
      help: "Total number of HTTP errors",
      labelNames: ["method", "route", "status_code"],
    });
  }

  onModuleInit() {
    // Register default metrics (CPU, memory, etc.)
    collectDefaultMetrics();
  }

  recordRequest(
    method: string,
    route: string,
    statusCode: number,
    duration: number,
  ) {
    const labels = { method, route, status_code: statusCode.toString() };

    this.httpRequestDuration.observe(labels, duration);
    this.httpRequestTotal.inc(labels);

    if (statusCode >= 400) {
      this.httpErrorsTotal.inc(labels);
    }
  }
}
