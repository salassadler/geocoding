import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { searchSchema } from "../schemas/geocode.js";

const searchRoute: FastifyPluginAsync = async (app) => {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/search",
    { schema: searchSchema },
    async (request, reply) => {
      const { q, limit = "10" } = request.query;
      const results = await request.server.geocodeService.search(q, parseInt(limit, 10));
      return reply.send(results);
    }
  );
};

export default searchRoute;
