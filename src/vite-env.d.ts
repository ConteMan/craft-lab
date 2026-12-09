/// <reference types="vite/client" />

declare module 'virtual:craft-lab-studies' {
  import type { LoadedStudy } from './types';
  export const studies: LoadedStudy[];
}
