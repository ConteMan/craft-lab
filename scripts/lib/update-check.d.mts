export type InstallChannel = 'homebrew' | 'scoop' | 'npx' | 'pnpm-global' | 'npm-global' | 'git';

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string | null;
  channel: InstallChannel;
  upgradeCommand: string;
  updateAvailable: boolean;
  disabled?: boolean;
}

export function detectInstallChannel(pkgRoot: string, entryPath?: string): InstallChannel;
export function compareSemver(current: string, latest: string): number;
export function craftLabCacheDir(): string;
export function checkForUpdate(options: { force?: boolean; currentVersion: string; pkgRoot: string; entryPath?: string }): Promise<UpdateInfo>;
