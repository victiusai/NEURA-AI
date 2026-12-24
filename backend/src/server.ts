import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { env, corsOrigins } from "./config/env.js";
import { errorHandler } from "./middleware/error-handler.js";
import { registerHealthRoutes } from "./api/routes/health.js";
import { registerAiRoutes } from "./api/routes/ai.js";
import { registerLibraryRoutes } from "./api/routes/library.js";

export function buildServer() {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    trustProxy: true
  });

  app.setErrorHandler(errorHandler);
  app.register(cors, {
    origin: corsOrigins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["authorization", "content-type"]
  });
  app.register(rateLimit, {
    global: true,
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW_MS
  });

  registerHealthRoutes(app);
  registerAiRoutes(app);
  registerLibraryRoutes(app);
  return app;
}

if (process.env.NODE_ENV !== "test") {
  const app = buildServer();
  app.listen({ port: env.PORT, host: env.HOST }).catch(error => {
    app.log.error(error);
    process.exit(1);
  });
}
