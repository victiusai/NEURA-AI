import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../auth/supabase.js";
import { createSignedUploadPath } from "../../library/storage.js";

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(120)
});

export function registerLibraryRoutes(app: FastifyInstance) {
  app.post("/api/library/upload-url", async (request, reply) => {
    const { user, accessToken } = await requireUser(request);
    const parsed = uploadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: { code: "VALIDATION_ERROR", message: "Invalid upload request", issues: parsed.error.flatten() }
      });
    }
    return createSignedUploadPath(user.id, accessToken, parsed.data.fileName);
  });
}
