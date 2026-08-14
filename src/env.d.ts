/// <reference types="vite/client" />

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      readonly FB_PAGE_ID?: string;
      readonly FB_PAGE_ACCESS_TOKEN?: string;
    }
  }
}

export {};
