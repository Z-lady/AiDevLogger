import { ensureEnvironment } from "./detector.js";
import { runClaude, runCodex, runQoder } from "./launcher.js";
import { type SupportedModel } from "../types/models.js";

export async function claudeAdapter(model: SupportedModel): Promise<void> {
  const result = await ensureEnvironment(model);
  if (result !== "success") return;

  await runClaude([]);
}

export async function codexAdapter(model: SupportedModel): Promise<void> {
  const result = await ensureEnvironment(model);
  if (result !== "success") return;

  await runCodex([]);
}

export async function qoderAdapter(model: SupportedModel): Promise<void> {
  const result = await ensureEnvironment(model);
  if (result !== "success") return;

  await runQoder([]);
}
