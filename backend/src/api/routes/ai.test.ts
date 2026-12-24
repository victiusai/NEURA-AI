import { describe, expect, it } from "vitest";
import { z } from "zod";

describe("AI request validation contract", () => {
  const chatSchema = z.object({
    messages: z.array(z.object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string().trim().min(1).max(20_000)
    })).min(1).max(100)
  });

  it("accepts a valid text chat request", () => {
    expect(chatSchema.safeParse({
      messages: [{ role: "user", content: "Hello" }]
    }).success).toBe(true);
  });

  it("rejects an empty message", () => {
    expect(chatSchema.safeParse({
      messages: [{ role: "user", content: " " }]
    }).success).toBe(false);
  });
});
