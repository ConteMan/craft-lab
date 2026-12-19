/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASSET_BASE_URL?: string;
  readonly VITE_SITE_HOME_URL?: string;
}

declare const __CRAFT_LAB_VERSION__: string;
declare const __CRAFT_LAB_COMMIT__: string;

declare module 'virtual:craft-lab-studies' {
  export const studies: import('./types').LoadedStudy[];
  export const research: {
    documents: string[];
    patterns: import('./lib/research-types').ResearchPattern[];
    diagnostics: import('./lib/research-types').ResearchDiagnostic[];
  };
}
