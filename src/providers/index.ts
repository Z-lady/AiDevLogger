import { runClaude, runCodex, runQoder } from "../core/launcher.js";
import type { SupportedModel } from "../types/models.js";
import type { ProviderAdapter } from "./types.js";

export const providerAdapters: Record<SupportedModel, ProviderAdapter> = {
  claude: {
    id: "claude",
    description:
      "Claude Code with session-scoped ai-dev-logger plugin injection.",
    launchMode: "sessionPlugin",
    run: runClaude,
  },
  codex: {
    id: "codex",
    description:
      "Codex CLI direct launcher. Hook integration is not enabled yet.",
    launchMode: "direct",
    run: runCodex,
  },
  qoder: {
    id: "qoder",
    description:
      "Qoder CLI direct launcher. Managed hook config is not enabled yet.",
    launchMode: "managedConfig",
    run: runQoder,
  },
};

export function getProviderAdapter(
  provider: string,
): ProviderAdapter | undefined {
  return providerAdapters[provider as SupportedModel];
}
