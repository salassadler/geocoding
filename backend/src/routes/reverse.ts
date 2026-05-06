import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { reverseSchema } from "../schemas/geocode.js";

const reverseRoute: FastifyPluginAsync = async (app) => {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/reverse",
    { schema: reverseSchema },
    async (request, reply) => {
      const lat = parseFloat(request.query.lat);
      const lng = parseFloat(request.query.lng);
      const result = await request.server.geocodeService.reverse(lat, lng);
      return reply.send(result);
    }
  );
};

export default reverseRoute;
