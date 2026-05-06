import type { FastifyPluginAsync } from "fastify";
import pool from "../db/pool.js";

/**
 * Two-probe health check pattern used by Kubernetes and most container platforms:
 *
 * /health/live  — liveness:  is the process alive and not deadlocked?
 *                             If this fails, the container is restarted.
 *
 * /health/ready — readiness: can the process serve traffic?
 *                             If this fails, the load balancer stops sending requests
 *                             but does NOT restart the container.
 */
const healthRoute: FastifyPluginAsync = async (app) => {
  app.get("/live", { schema: { tags: ["health"] } }, async () => ({
    status: "ok",
  }));

  app.get(
    "/ready",
    { schema: { tags: ["health"] } },
    async (_request, reply) => {
      try {
        await pool.query("SELECT 1");
        return reply.send({ status: "ok", db: "connected" });
      } catch (err) {
        app.log.error(err, "Readiness check failed — DB unreachable");
        return reply
          .status(503)
          .send({ status: "unavailable", db: "disconnected" });
      }
    }
  );
};

export default healthRoute;
