import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { aiProvider } from "../../ai/index.js";
import { requireUser } from "../../auth/supabase.js";

const chatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(["system", "user", "assistant"]),
    content: z.string().trim().min(1).max(20_000)
  })).min(1).max(100),
  model: z.string().trim().max(100).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(100_000).optional()
});

export function registerAiRoutes(app: FastifyInstance) {
  app.get("/api/ai/status", async () => aiProvider.status());

  app.post("/api/ai/chat", async (request, reply) => {
    await requireUser(request);
    const parsed = chatSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: "VALIDATION_ERROR", message: "Invalid AI chat request", issues: parsed.error.flatten() }
      });
    }
    return aiProvider.chat(parsed.data);
  });
}
