import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
  const publicCode = statusCode === 500 ? "INTERNAL_ERROR" : (error.code || error.message);

  request.log.error({ err: error, method: request.method, url: request.url }, "request failed");
  return reply.code(statusCode).send({
    error: {
      code: publicCode,
      message: statusCode >= 500 ? "Internal server error" : error.message,
      ...(env.NODE_ENV === "development" && statusCode >= 500 ? { detail: error.message } : {})
    }
  });
}
