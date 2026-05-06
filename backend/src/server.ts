import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
  serializerCompiler,
  validatorCompiler,
  jsonSchemaTransform,
} from "@fastify/type-provider-zod";
import { config } from "./config.js";
import pool from "./db/pool.js";
import servicesPlugin from "./plugins/services.js";
import searchRoute from "./routes/search.js";
import reverseRoute from "./routes/reverse.js";
import healthRoute from "./routes/health.js";
import { NotFoundError, ValidationError } from "./errors/index.js";

const app = Fastify({
  logger: config.NODE_ENV !== "test",
});

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

// Centralized error handler — translates domain errors to HTTP responses.
// Routes throw typed errors; this is the single place that decides status codes.
app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
  if (error instanceof ValidationError || error instanceof NotFoundError) {
    return reply.status(error.statusCode).send({ error: error.message });
  }
  if (error.statusCode === 400) {
    return reply.status(400).send({ error: error.message });
  }
  app.log.error(error);
  return reply.status(500).send({ error: "Internal server error" });
});

// Drain the DB pool when Fastify closes (used by graceful shutdown below)
app.addHook("onClose", async () => {
  await pool.end();
});

// Expose Fastify's auto-generated request ID as a response header.
// Clients can log this to correlate frontend errors with backend traces.
app.addHook("onSend", (_request, reply, _payload, done) => {
  reply.header("x-request-id", _request.id);
  done();
});

await app.register(helmet);

await app.register(rateLimit, {
  max: 60,
  timeWindow: "1 minute",
  errorResponseBuilder: () => ({
    error: "Too many requests — please wait before retrying.",
  }),
});

await app.register(cors, {
  origin: ["http://localhost:5173"],
});

// OpenAPI spec — transform converts Zod schemas to JSON Schema automatically
await app.register(swagger, {
  openapi: {
    info: {
      title: "Geocoding API",
      description: "ZIP code search and reverse geocoding for US locations",
      version: "1.0.0",
    },
    tags: [
      { name: "geocode", description: "Search and reverse geocoding endpoints" },
      { name: "health", description: "Service health probes" },
    ],
  },
  transform: jsonSchemaTransform,
});

// Interactive Swagger UI at /docs
await app.register(swaggerUi, {
  routePrefix: "/docs",
  uiConfig: { docExpansion: "list" },
});

await app.register(servicesPlugin);
await app.register(searchRoute, { prefix: "/api/geocode" });
await app.register(reverseRoute, { prefix: "/api/geocode" });
await app.register(healthRoute, { prefix: "/health" });

try {
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

// Graceful shutdown — gives in-flight requests time to finish before exiting.
// SIGTERM is sent by Docker/Kubernetes when stopping a container.
// SIGINT is sent by Ctrl+C in a terminal.
const shutdown = async (signal: string) => {
  app.log.info(`Received ${signal} — shutting down gracefully`);
  await app.close(); // stops accepting new requests + triggers onClose hook (drains pool)
  process.exit(0);
};

process.on("SIGTERM", () => { shutdown("SIGTERM").catch(() => process.exit(1)); });
process.on("SIGINT",  () => { shutdown("SIGINT").catch(() => process.exit(1)); });
