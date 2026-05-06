import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";
import pool from "../db/pool.js";
import { PostgresZipCodeRepository } from "../repositories/zipCode.js";
import { GeocodeService } from "../services/geocode.js";

/**
 * Registers GeocodeService on the Fastify instance as `app.geocodeService`.
 *
 * Using fastify-plugin (fp) breaks encapsulation so the decorator is visible
 * to all child plugins — without fp, decorators are scoped to the registering
 * plugin only.
 */
const servicesPlugin: FastifyPluginAsync = fp(async (app) => {
  const repo = new PostgresZipCodeRepository(pool);
  const geocodeService = new GeocodeService(repo);
  app.decorate("geocodeService", geocodeService);
});

export default servicesPlugin;

// Extend Fastify's type system so `app.geocodeService` is fully typed
declare module "fastify" {
  interface FastifyInstance {
    geocodeService: GeocodeService;
  }
}
