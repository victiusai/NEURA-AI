export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiChatRequest {
  messages: AiMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AiChatResult {
  text: string;
  model: string;
  provider: string;
}

export interface AiProvider {
  readonly name: string;
  readonly configured: boolean;
  status(): Promise<{ configured: boolean; provider: string; model: string | null }>;
  chat(request: AiChatRequest): Promise<AiChatResult>;
}
