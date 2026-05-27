#!/usr/bin/env node

import { claudeAdapter, codexAdapter } from "./core/adapters";
import { SUPPORTED_MODELS, type SupportedModel } from "./types/models";
import { logError } from "./utils/log";

const adapters: Record<
  SupportedModel,
  (model: SupportedModel) => Promise<void>
> = {
  claude: claudeAdapter,
  codex: codexAdapter,
};

const modelList = SUPPORTED_MODELS.join(", ");

async function main(): Promise<void> {
  const [, model] = process.argv.slice(2);

  if (!model) {
    logError(`Please specify a model. Supported models: ${modelList}`);
    process.exit(1);
  }

  const key = model as keyof typeof adapters;

  const adapter = adapters[key];
  if (!adapter) {
    logError(`Invalid model. Supported models: ${modelList}`);
    process.exit(1);
  }

  await adapter(key);
}

main().catch((error: unknown) => {
  logError(
    "An error occurred:",
    error instanceof Error ? error.message : String(error),
  );
  process.exit(1);
});
