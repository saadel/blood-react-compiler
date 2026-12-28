export interface BrcPluginOptions {
  /** RegExp matching files to transform. Defaults to `/\.[jt]sx$/`. */
  include?: RegExp;
  /** RegExp matching files to skip. Defaults to `/node_modules/`. */
  exclude?: RegExp;
  /**
   * `"infer"` compiles components/hooks automatically (default).
   * `"annotation"` only compiles files containing a `"use memo"` directive.
   */
  compilationMode?: "infer" | "annotation";
  /** Optional override path to a `brc.wasm` binary. */
  wasmPath?: string;
}

export interface BrcVitePlugin {
  name: string;
  enforce: "pre";
  buildStart(): void;
  transform(
    code: string,
    id: string,
  ): { code: string; map: { version: number; file: string; sources: string[]; sourcesContent: string[]; names: string[]; mappings: string } } | null;
}

export default function brc(options?: BrcPluginOptions): BrcVitePlugin;
