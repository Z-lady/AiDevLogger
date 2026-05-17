export type ClaudeSettingsScope = "local" | "project" | "user";

export interface CommandScanResult {
  name: "claude";
  exists: boolean;
  path?: string;
  version?: string;
  error?: string;
}

export interface SettingsScanResult {
  scope: ClaudeSettingsScope;
  path: string;
  exists: boolean;
  readable: boolean;
  parseable: boolean;
  hasLoggerHook: boolean;
  parseError?: string;
}

export interface ClaudeScanResult {
  provider: "claude";
  cwd: string;
  command: CommandScanResult;
  settings: SettingsScanResult[];
  recommendedScope: ClaudeSettingsScope;
  canEnable: boolean;
  warnings: string[];
}

