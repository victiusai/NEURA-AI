import { OpenAiCompatibleProvider } from "./openai-compatible.js";
import type { AiProvider } from "./types.js";

export const aiProvider: AiProvider = new OpenAiCompatibleProvider();
