export const SUPPORTED_MODELS = ["claude", "codex"] as const;

export type SupportedModel = (typeof SUPPORTED_MODELS)[number];
