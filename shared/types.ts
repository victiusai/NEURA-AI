export interface ApiError {
  code: string;
  message: string;
  issues?: unknown;
  detail?: string;
}

export interface AiStatus {
  configured: boolean;
  provider: string;
  model: string | null;
}
