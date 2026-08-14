/// <reference types="vite/client" />

declare module "*.wasm?module" {
  const mod: WebAssembly.Module;
  export default mod;
}

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      readonly FB_PAGE_ID?: string;
      readonly FB_PAGE_ACCESS_TOKEN?: string;
    }
  }
}

export {};
