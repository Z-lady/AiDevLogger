import { ensureEnvironment } from "./detector";
import { spawnClaude } from "./proxy";
import { type SupportedModel } from "../types/models";

export async function claudeAdapter(model: SupportedModel): Promise<void> {
  const result = await ensureEnvironment(model);
  if (result !== "success") return;

  await spawnClaude();
}

export async function codexAdapter(model: SupportedModel): Promise<void> {
  const result = await ensureEnvironment(model);
  if (result !== "success") return;

  // TODO: spawnCodex
}
