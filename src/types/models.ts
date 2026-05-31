export const SUPPORTED_MODELS = ["claude", "codex", "qoder"] as const;

export type SupportedModel = (typeof SUPPORTED_MODELS)[number];
