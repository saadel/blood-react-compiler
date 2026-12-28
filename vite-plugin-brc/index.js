import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DEFAULT_WASM = fileURLToPath(new URL("./brc.wasm", import.meta.url));
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Minimal zero-dependency Base64 VLQ encoder for Source Map v3 mappings.
function vlq(value) {
  let n = value < 0 ? ((-value) << 1) | 1 : value << 1;
  let out = "";
  do {
    let digit = n & 31;
    n >>>= 5;
    if (n > 0) digit |= 32;
    out += B64[digit];
  } while (n > 0);
  return out;
}

// Maps each emitted line to the closest original source line (monotonic).
function mapGeneratedLines(original, generated) {
  const origLines = original.split("\n");
  const genLines = generated.split("\n");
  const origTrim = origLines.map((l) => l.trim());
  const identRe = /[A-Za-z_$][\w$]*|\d+|["'`][^"'`]+["'`]/g;
  const lineMap = new Array(genLines.length);
  let cursor = 0;

  for (let gi = 0; gi < genLines.length; gi++) {
    const gTrim = genLines[gi].trim();
    let match = -1;

    if (gTrim.length >= 2) {
      for (let oi = cursor; oi < origLines.length; oi++) {
        if (origTrim[oi] === gTrim) {
          match = oi;
          break;
        }
      }
      if (match < 0) {
        const tokens = (gTrim.match(identRe) || []).filter((t) => t.length >= 3);
        if (tokens.length > 0) {
          outer: for (let oi = cursor; oi < origLines.length; oi++) {
            for (const tok of tokens) {
              if (origLines[oi].includes(tok)) {
                match = oi;
                break outer;
              }
            }
          }
        }
      }
      if (match < 0) {
        for (let oi = cursor; oi < origLines.length; oi++) {
          if (origTrim[oi].length >= 4 && gTrim.includes(origTrim[oi])) {
            match = oi;
            break;
          }
        }
      }
    }

    if (match >= 0) {
      cursor = match;
    } else {
      // Compiler-generated scaffolding (cache guard, headers, temporaries) anchors to
      // the current original line so stack frames still land inside the source.
      match = Math.min(cursor, Math.max(0, origLines.length - 1));
    }
    lineMap[gi] = match;
  }
  return lineMap;
}

function buildSourceMap(original, generated, id) {
  const lineMap = mapGeneratedLines(original, generated);
  let prevOrigLine = 0;
  const mappings = lineMap
    .map((origLine) => {
      const seg =
        vlq(0) +
        vlq(0) +
        vlq(origLine - prevOrigLine) +
        vlq(0);
      prevOrigLine = origLine;
      return seg;
    })
    .join(";");

  return {
    version: 3,
    file: id,
    sources: [id],
    sourcesContent: [original],
    names: [],
    mappings,
  };
}

function createCompiler(wasmPath = DEFAULT_WASM) {
  const bytes = readFileSync(wasmPath);
  const mod = new WebAssembly.Module(bytes);
  const inst = new WebAssembly.Instance(mod, {});
  const { memory, brc_compile, brc_compile_sourcemap } = inst.exports;

  const callExport = (fn, source) => {
    const input = encoder.encode(source);
    const inPtr = 1024;
    const outPtr = inPtr + input.length + 64;
    const cap = Math.max(65536, input.length * 4);
    new Uint8Array(memory.buffer, inPtr, input.length).set(input);
    const written = fn(inPtr, input.length, outPtr, cap);
    if (written < 0) return null;
    return decoder.decode(new Uint8Array(memory.buffer, outPtr, written));
  };

  return {
    compile: (source) => callExport(brc_compile, source),
    compileMappings: typeof brc_compile_sourcemap === "function"
      ? (source) => callExport(brc_compile_sourcemap, source)
      : null,
  };
}

/**
 * Zero-dependency Vite plugin powered by the freestanding Blood WASM compiler (imports: []).
 * Emits Source Map v3 with offline VLQ line mappings back to the original TSX/JSX source.
 *
 * @param {{ include?: RegExp, exclude?: RegExp, compilationMode?: "infer" | "annotation", wasmPath?: string }} [options]
 */
export default function brc(options = {}) {
  const include = options.include ?? /\.[jt]sx$/;
  const exclude = options.exclude ?? /node_modules/;
  const compilationMode = options.compilationMode ?? "infer";
  const directiveRe = /["']use memo["']/;
  let compiler = null;

  return {
    name: "vite-plugin-brc",
    enforce: "pre",
    buildStart() {
      if (!compiler) compiler = createCompiler(options.wasmPath);
    },
    transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!include.test(cleanId) || exclude.test(cleanId)) return null;
      if (compilationMode === "annotation" && !directiveRe.test(code)) return null;
      if (!compiler) compiler = createCompiler(options.wasmPath);
      const out = compiler.compile(code);
      if (out === null || out === code) return null;
      const nativeMappings = compiler.compileMappings ? compiler.compileMappings(code) : null;
      const map = nativeMappings
        ? {
            version: 3,
            file: cleanId,
            sources: [cleanId],
            sourcesContent: [code],
            names: [],
            mappings: nativeMappings,
          }
        : buildSourceMap(code, out, cleanId);
      return { code: out, map };
    },
  };
}
