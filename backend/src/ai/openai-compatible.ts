import { env } from "../config/env.js";
import type { AiChatRequest, AiChatResult, AiProvider } from "./types.js";

export class OpenAiCompatibleProvider implements AiProvider {
  readonly name = "openai-compatible";

  get configured() {
    return Boolean(env.AI_API_KEY && env.AI_MODEL);
  }

  async status() {
    return {
      configured: this.configured,
      provider: this.name,
      model: env.AI_MODEL ?? null
    };
  }

  async chat(request: AiChatRequest): Promise<AiChatResult> {
    if (!this.configured) {
      const error = new Error("AI_NOT_CONFIGURED");
      Object.assign(error, { statusCode: 503 });
      throw error;
    }

    const response = await fetch(`${env.AI_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.AI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: request.model ?? env.AI_MODEL,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens
      }),
      signal: AbortSignal.timeout(60_000)
    });

    if (!response.ok) {
      const error = new Error("AI_PROVIDER_ERROR");
      Object.assign(error, { statusCode: 502 });
      throw error;
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };
    const text = payload.choices?.[0]?.message?.content;
    if (!text) {
      const error = new Error("AI_PROVIDER_EMPTY_RESPONSE");
      Object.assign(error, { statusCode: 502 });
      throw error;
    }

    return { text, model: payload.model ?? env.AI_MODEL!, provider: this.name };
  }
}
