<p align="center">
  <img src="assets/logo.svg" alt="blood-react-compiler logo" width="136" height="136" />
</p>

<h1 align="center">blood-react-compiler (<code>brc</code>)</h1>

<p align="center">An auto-memoizing TSX/JSX compiler written in <a href="https://blood-lang.org">Blood</a>.</p>

<p align="center">
  <strong>1.05 MB</strong> native binary · <strong>75 KB</strong> gzipped WASM (<code>imports: []</code>) · <strong>100/100</strong> official Meta fixtures · <strong>27/27</strong> runtime execution parity
</p>

<p align="center">
  <a href="https://saadel.dev/brc/"><strong>Live Playground</strong></a> · <a href="#vite-plugin"><strong>Vite Plugin</strong></a> · <a href="#benchmarks"><strong>Benchmarks</strong></a> · <a href="#parity"><strong>Parity</strong></a>
</p>

---

## Before / After

```tsx
// Input (TSX)
interface BadgeProps {
  label: string;
  count?: number;
}

export function Badge({ label, count = 0 }: BadgeProps) {
  return <span className="badge">{label}: {count}</span>;
}
```

```jsx
// Output (brc compile)
import { c as _c } from "react/compiler-runtime";

export function Badge({ label, count = 0 }) {
  const $ = _c(3);
  let t0;
  if ($[0] !== label || $[1] !== count) {
    t0 = <span className="badge">{label}: {count}</span>;
    $[0] = label;
    $[1] = count;
    $[2] = t0;
  } else {
    t0 = $[2];
  }
  return t0;
}
```

Static allocations emit React's sentinel guard (`Symbol.for("react.memo_cache_sentinel")`). `useMemo` and `useCallback` are unwrapped directly into `$[i]` cache slots; `"use no memo"` opts out at file or function level.

## Vite Plugin

`vite-plugin-brc` wraps the freestanding 75 KB WASM module with zero dependencies and VLQ Source Map v3 support:

```js
// vite.config.js
import brc from "./vite-plugin-brc/index.js";

export default {
  plugins: [brc()],
};
```

See [examples/vite-react-app/](examples/vite-react-app/) for a working React 19 + Vite setup.

## Benchmarks

600 generated TSX components (51,000 lines, 1.27 MB) across state/effects, `useMemo`/`useCallback` lists, and conditional forms ([bench/gen_corpus.py](bench/gen_corpus.py)). Measured on Apple Silicon (median of 3 runs):

| Compiler | Scope | Total | ms/file | Peak RSS | Artifact |
|---|---|---:|---:|---:|---|
| `babel-plugin-react-compiler` (Node 22) | Full production React Compiler | **5,523.6 ms** | 9.206 | 322.5 MiB | 15 MB `node_modules` |
| `oxc-transform-react` (Rust, `--release`) | TS + JSX transform (no memoization) | **20.3 ms** | 0.034 | 5.6 MiB | 2.9 MB binary |
| **`brc`** (Blood 0.0.25, `--release`) | Parse + HIR/SSA + reactive scopes + codegen | **23.3 ms** | 0.039 | 5.0 MiB | **1.05 MB** bin / **75 KB** gz WASM |

*`oxc-transform-react` does not perform auto-memoization and is included as a native Rust TSX/JSX baseline.*

## Parity

### Official Meta React Compiler Suite (100 fixtures)

Fetched from `facebook/react` via [scripts/fetch_official_fixtures.py](scripts/fetch_official_fixtures.py) and graded by [scripts/run_parity.py](scripts/run_parity.py) ([full scorecard](parity_results.md)):

| Check | Passing |
|---|---:|
| **All 4 checks (200-fixture slice)** | **186 / 200** (`200/200` valid JS/JSX, `200/200` IR, `195/200` decision) |
| Decision parity (`## Error` vs `## Code`) | **100 / 100** |
| Valid JS/JSX (TypeScript parser) | **100 / 100** |
| IR invariants (`verify_ssa` + `verify_cache_slots`) | **100 / 100** |
| Memoization parity (matches Meta's `_c(N)` decision) | **85 / 85** |

### Runtime Execution Parity

`node scripts/run_runtime_parity.mjs` executes **27/27** uncompiled vs. `brc`-compiled components across 3 renders using a `react/compiler-runtime` shim, asserting deep-equal output on render 1, strict `===` cache hits on render 2 (same props), and fresh recomputation on render 3 (changed props).

## Architecture

Flat `u32`-indexed arena storage throughout (`Vec` pools, no recursive heap graphs):

- [`src/lexer.blood`](src/lexer.blood) — Span-based TSX/JSX lexer
- [`src/parser.blood`](src/parser.blood) — Arena AST, TS stripping, Rules-of-React checks, directives
- [`src/hir.blood`](src/hir.blood) — CFG lowering (`BasicBlock`, `HirInstr`, loops, closure captures)
- [`src/ssa.blood`](src/ssa.blood) — Dominance, Phi insertion, DFS renaming, `verify_ssa`
- [`src/reactive.blood`](src/reactive.blood) — Reactivity/mutability inference, scope merging, `$[i]` allocation
- [`src/codegen.blood`](src/codegen.blood) — `react/compiler-runtime` emitter, JSON dumps, `verify_cache_slots`
- [`src/main.blood`](src/main.blood) — CLI using typed effects (`needs { std.sys.Fs }`)
- [`wasm/src/lib.blood`](wasm/src/lib.blood) — Freestanding `wasm32-unknown-unknown` exports (`imports: []`)

## Usage

```sh
# Check, test, and build native binary
blood check --all-errors
blood test
blood build brc.main -o brc --release

# Compile files or directories
./brc compile fixtures/01_basic_prop.tsx
./brc compile fixtures/01_basic_prop.tsx --dump-hir
./brc compile fixtures/01_basic_prop.tsx --dump-scopes
./brc compile ./src --out ./dist

# Build freestanding WASM (requires wasm-ld)
BLOOD_WASM_LD=/path/to/wasm-ld \
  blood build brc_wasm --target wasm32-unknown-unknown --emit cdylib --opt z --lto full -o playground/brc.wasm

# Run parity suites
python3 scripts/fetch_official_fixtures.py && python3 scripts/run_parity.py
node scripts/run_runtime_parity.mjs
```

## Current Boundaries

`brc` v0.7 targets modern TSX/JSX components and hooks. Current boundaries vs. `babel-plugin-react-compiler`:

- **Alias & effect analysis:** Intraprocedural with 6-hop alias-chain propagation — validates Rules of React (`ref.current` reads, `const`/global reassignments, uncalled hook globals/properties, frozen-value mutations like `x.push()` after JSX, `delete` on global/param properties, global/function-property mutations, prop mutations in nested functions, and hook/prop/state mutations). Does not yet track cross-branch alias cycles or custom library purity annotations.
- **Control flow:** `if`/`else`, ternaries, `for`/`for..of`/`while`/`do..while` loops, `try`/`catch`/`finally`, and `switch` (verbatim lowering) are supported.
- **JS/TS syntax:** Compiles functional components/hooks including regex literals, tagged templates, and object method shorthand; top-level `class`, `function*` generators, and `@decorator` declarations are parsed and preserved verbatim.

## License

MIT
