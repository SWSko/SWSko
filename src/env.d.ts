/// <reference types="vite/client" />

declare global {
  /** Jedinečný identifikátor buildu (vkladá vite.config.ts). */
  const __SWS_BUILD_ID__: string;

  namespace NodeJS {
    interface ProcessEnv {
      readonly FB_PAGE_ID?: string;
      readonly FB_PAGE_ACCESS_TOKEN?: string;
    }
  }
}

export {};
