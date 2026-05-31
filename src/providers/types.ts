import type { SupportedModel } from "../types/models";

export interface ProviderAdapter {
  id: SupportedModel;
  description: string;
  launchMode: "sessionPlugin" | "managedConfig" | "direct";
  run(args: string[]): Promise<void>;
}
