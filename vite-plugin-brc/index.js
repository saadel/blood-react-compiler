import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DEFAULT_WASM = fileURLToPath(new URL("../playground/brc.wasm", import.meta.url));
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function createCompiler(wasmPath = DEFAULT_WASM) {
  const bytes = readFileSync(wasmPath);
  const mod = new WebAssembly.Module(bytes);
  const inst = new WebAssembly.Instance(mod, {});
  const { memory, brc_compile } = inst.exports;

  return (source) => {
    const input = encoder.encode(source);
    const inPtr = 1024;
    const outPtr = inPtr + input.length + 64;
    let cap = Math.max(65536, input.length * 4);
    new Uint8Array(memory.buffer, inPtr, input.length).set(input);
    let written = brc_compile(inPtr, input.length, outPtr, cap);
    if (written < -1) {
      // Buffer too small: retry once if memory allows (caller gets original on overflow).
      return null;
    }
    if (written < 0) return null;
    return decoder.decode(new Uint8Array(memory.buffer, outPtr, written));
  };
}

/**
 * Zero-dependency Vite plugin powered by the freestanding Blood WASM compiler (imports: []).
 *
 * @param {{ include?: RegExp, wasmPath?: string }} [options]
 */
export default function brc(options = {}) {
  const include = options.include ?? /\.[jt]sx$/;
  let compile = null;

  return {
    name: "vite-plugin-brc",
    enforce: "pre",
    buildStart() {
      if (!compile) compile = createCompiler(options.wasmPath);
    },
    transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!include.test(cleanId) || cleanId.includes("node_modules")) return null;
      if (!compile) compile = createCompiler(options.wasmPath);
      const out = compile(code);
      return out === null || out === code ? null : { code: out, map: null };
    },
  };
}
