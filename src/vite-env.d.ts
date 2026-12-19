/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASSET_BASE_URL?: string;
  readonly VITE_SITE_HOME_URL?: string;
}

declare const __CRAFT_LAB_VERSION__: string;
declare const __CRAFT_LAB_COMMIT__: string;

declare module 'virtual:craft-lab-studies' {
  import type { LoadedStudy } from './types';
  export const studies: LoadedStudy[];
}
