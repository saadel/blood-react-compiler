import { defineConfig } from "vite";
import brc from "vite-plugin-brc";
import { fileURLToPath } from "node:url";

const wasmPath = fileURLToPath(new URL("../../playground/brc.wasm", import.meta.url));

export default defineConfig({
  plugins: [brc({ wasmPath })],
  esbuild: {
    jsx: "automatic",
  },
  build: {
    minify: false,
    rollupOptions: {
      // Keep the compiler-runtime import visible in the built bundle so the
      // generated `_c(N)` cache calls and react/compiler-runtime wiring can be inspected.
      external: ["react/compiler-runtime"],
    },
  },
});
