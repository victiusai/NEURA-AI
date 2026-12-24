export interface VideoGenerationProvider {
  readonly name: string;
  readonly configured: boolean;
  generate(input: { prompt: string }): Promise<never>;
}

export const videoGenerationStatus = {
  configured: Boolean(process.env.VIDEO_PROVIDER_API_KEY),
  provider: "not-configured",
  status: "not_implemented"
} as const;
