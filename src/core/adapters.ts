import { ensureEnvironment } from "./detector";
import { runClaude, runCodex, runQoder } from "./launcher";
import { type SupportedModel } from "../types/models";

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
