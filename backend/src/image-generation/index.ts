export interface ImageGenerationProvider {
  readonly name: string;
  readonly configured: boolean;
  generate(input: { prompt: string }): Promise<never>;
}

export const imageGenerationStatus = {
  configured: Boolean(process.env.IMAGE_PROVIDER_API_KEY),
  provider: "not-configured",
  status: "not_implemented"
} as const;
