declare module "jsfive" {
  export class File {
    constructor(buffer: ArrayBuffer, name?: string);
    keys: string[];
    attrs: Record<string, number | string>;
    get(path: string): unknown;
  }
}
