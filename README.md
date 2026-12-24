# blood-react-compiler (`brc`)

An auto-memoizing TSX/JSX compiler written in pure Blood (zero `unsafe`, zero C/FFI), implementing the React Compiler pipeline (Lexer → TSX Parser → HIR → SSA → Reactive Scopes → `react/compiler-runtime` codegen).

Compiles to a **942 KB native binary** and a **266 KB WebAssembly module (91 KB gzipped, zero host imports)** with a **[live 3-pane browser playground](https://saadel.dev/brc/)** (`playground/index.html`), a zero-dependency Vite plugin with VLQ source maps (`vite-plugin-brc/`), and a React 19 example app (`examples/vite-react-app/`).

## What's New in v0.4

- **`"use no memo"` / `"use memo"` directives** — recognized as directive prologues at file top level or as the first statement of a component/hook body. File-level `"use no memo"` skips compilation (passthrough); function-level `"use no memo"` emits the TS-stripped declaration unchanged while sibling components keep compiling; `"use memo"` forces memoization and preserves the directive.
- **Node runtime execution parity harness** — `node scripts/run_runtime_parity.mjs` compiles 25 fixture components with the native `brc` binary and executes both uncompiled and compiled versions for 3 renders each under a minimal `react/compiler-runtime` cache shim + JSX factory. Verifies initial-render deep equality, cache-hit referential identity (same JSX/object/callback allocation on unchanged props), and changed-prop branch updates. Current result: **25/25 fixtures passed** across props, sentinel, hooks, objects, callbacks, control flow, lists, loops, state, and effects.
- **VLQ source maps in `vite-plugin-brc`** — zero-dependency Base64 VLQ encoder emits Source Map v3 (`version: 3`, `sources`, `sourcesContent`, non-empty `mappings`) mapping generated lines back to the original TSX/JSX lines.
- **React 19 + Vite example app** — `examples/vite-react-app/` wires `brc()` into Vite with a memoized child, a `useMemo`/`useCallback` + `for`-loop list, and a sibling `"use no memo"` component.

## Before / After

**Input (`TSX`):**

```tsx
interface BadgeProps {
  label: string;
  count?: number;
}

export function Badge({ label, count = 0 }: BadgeProps) {
  return <span className="badge">{label}: {count}</span>;
}
```

**Output (`brc compile`):**

```jsx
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

Static allocations with zero reactive dependencies emit React Compiler's sentinel guard:

```jsx
if ($[0] === Symbol.for("react.memo_cache_sentinel")) {
  t0 = <header className="banner">Welcome</header>;
  $[0] = t0;
} else {
  t0 = $[0];
}
```

## 3-Way Benchmark (600 Realistic TSX Components)

Generated with [`bench/gen_corpus.py`](bench/gen_corpus.py): **600 `.tsx` files, 51,000 lines (85.0 lines/file), 1,266,744 bytes (~2.1 KB/file)** across three realistic component shapes (state/effects panel, arrow list with `useMemo`/`useCallback`, form editor with conditional early returns).

All measurements on the same Apple Silicon macOS machine, 3 runs each (median shown; raw runs listed below).

| Compiler | What it runs | Total (ms) | ms/file | Throughput | Peak RSS | Artifact size |
|---|---|---:|---:|---:|---:|---:|
| **`babel-plugin-react-compiler`** (Node v22.19.0) | Full React Compiler (Babel AST + HIR/SSA + full optimization + codegen) | **5,523.6** | 9.206 | 108.6 files/s (0.22 MB/s) | 322.5 MiB | 15 MB `node_modules` (6.9 MB plugin) |
| **`oxc-transform-react`** (Rust 1.99.1, `--release`, LTO thin) | `oxc_transformer` TS + React JSX transform (**no auto-memoization**) | **20.3** | 0.034 | 29,609 files/s (59.6 MB/s) | 5.6 MiB | 2.9 MB binary |
| **`brc`** (Blood 0.0.19, `--release`) | Scoped auto-memoizing TSX/JSX compiler (parse + HIR/SSA + scopes + codegen) | **21.6** | 0.036 | 27,778 files/s (58.7 MB/s) | 5.0 MiB | **942 KB** binary / **91 KB gz** WASM |

Raw 3-run totals (ms):
- `babel-plugin-react-compiler`: `5523.6`, `5528.1`, `5509.3` (600 ok, 0 errors, 400 memoized)
- `oxc-transform-react`: `33.2`, `20.3`, `18.5` (600 ok, 0 errors)
- `brc`: `22.8`, `21.6`, `21.3` (600 ok, 2,600 scopes, 22,400 cache slots, 0 bailouts — down from 3,000 scopes / 23,600 slots in v0.1 after `useMemo`/`useCallback` unwrapping)

Notes for apples-to-apples fairness:
- `babel-plugin-react-compiler` runs the full production React Compiler (broader language coverage, deeper alias/effect analysis, full JS/TS spec compliance).
- `oxc-transform-react` does **not** perform auto-memoization; it is included as a speed and binary-size baseline for a production Rust TSX/JSX parser + transformer + codegen.
- `brc` parses, lowers to HIR/SSA, infers reactive scopes, and emits `_c(N)` cache code for the standard v1 component/hook subset.
- `babel` ran with a 5-file warmup excluded from its timer; `brc` and `oxc` measured cold-process corpus loops (reading files before timing, identical to each other).

### Blood Microbenchmarks (`blood bench --samples 10`, `-O3`)

| Benchmark | Median | p95 | Peak RSS |
|---|---:|---:|---:|
| `brc.bench_lex_parse` | 3.9 µs/iter | 4.0 µs/iter | 2.2 MiB |
| `brc.bench_hir_ssa` | 9.1 µs/iter | 9.7 µs/iter | 2.1 MiB |
| `brc.bench_full_compile` | 20.4 µs/iter | 31.0 µs/iter | 2.2 MiB |

## Architecture

Flat `u32`-indexed arena storage throughout (`Vec` pools, no recursive heap pointer graphs):

- `src/lexer.blood` — span-based TSX/JSX lexer.
- `src/parser.blood` — arena AST parser, TypeScript stripping, hook-rule violation detection.
- `src/hir.blood` — lowers AST into `BasicBlock`s, `HirInstr`s, `Terminal`s (`Goto`/`Branch`/`Return`), and `Place`s with closure capture tracking.
- `src/ssa.blood` — Cooper-Harvey-Kennedy dominance, `PhiNode` insertion, dominator-tree DFS renaming, and `verify_ssa`.
- `src/reactive.blood` — reactivity/mutability inference, reactive scope grouping (hooks excluded), adjacent identical-dep merging, non-allocating scope pruning, and `$[0..N-1]` cache slot assignment.
- `src/codegen.blood` — React Compiler runtime JS/JSX emitter, `@derive(std.Json)` dumps (`--dump-hir`, `--dump-scopes`), and `verify_cache_slots`.
- `src/main.blood` — `@derive(cli.Command)` CLI using typed `needs { std.sys.Fs }` for deterministic `std.sys.MemFs` testing.
- `wasm/src/lib.blood` — separate workspace package exporting `brc_compile`, `brc_dump_hir`, `brc_dump_scopes` to `wasm32-unknown-unknown` (keeps core `brc` 100% FFI-free).

## Fixture Coverage (26 cases)

`fixtures/` covers:
1. Basic prop memoization
2. Destructured props with default values
3. Derived values feeding JSX
4. Static JSX (sentinel memoization)
5. Nested JSX elements
6. JSX fragments
7. Object literal props
8. Array literal props
9. Inline arrow callbacks with captures
10. Conditional early returns (`if`/`else`)
11. Ternary JSX expressions
12. `useState` hook
13. `useEffect` hook
14. Existing `useMemo` hook
15. Existing `useCallback` hook
16. Custom hook (`useCounter`)
17. Arrow function components
18. TypeScript stripping (`import type`, `type`, `interface`, `as`, generic calls)
19. Non-reactive module constants
20. Pure non-component helpers (untouched)
21. Adjacent identical-dependency scope merging
22. Primitive-only scope pruning
23. `.map()` list rendering
24. `for` loop component
25. Optional chaining, nullish coalescing, spread props
26. Invalid hook-rule bailout (conditional hook inside `if`)

All 26 fixtures pass `verify_ssa` and `verify_cache_slots` (every emitted `$[i]` strictly `< N` in `_c(N)`).

## Official React Compiler Parity Scorecard (v0.4)

Tested against **100 real fixtures** fetched from `facebook/react` (`compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler/`) via [`scripts/fetch_official_fixtures.py`](scripts/fetch_official_fixtures.py) and graded by [`scripts/run_parity.py`](scripts/run_parity.py). Full per-fixture breakdown in [`parity_results.md`](parity_results.md).

| Check | Passing | Total | Rate |
|---|---:|---:|---:|
| **All 4 checks** | **96** | 100 | 96.0% |
| 1. Decision parity (`## Error` vs `## Code`) | **100** | 100 | 100.0% |
| 2. Valid JS/JSX (TypeScript parser) | **100** | 100 | 100.0% |
| 3. IR invariants (`verify_ssa` + `verify_cache_slots`) | **100** | 100 | 100.0% |
| 4. Memoization parity (matches Meta's `_c(N)` decision) | **81** | 85 | 95.3% |

| Bucket | All 4 | Decision | Valid JS | IR | Memo |
|---|---:|---:|---:|---:|---:|
| `core` | 28/30 | 30/30 | 30/30 | 30/30 | 28/30 |
| `hooks` | 20/20 | 20/20 | 20/20 | 20/20 | 20/20 |
| `control_flow` | 18/20 | 20/20 | 20/20 | 20/20 | 18/20 |
| `alloc_scope` | 15/15 | 15/15 | 15/15 | 15/15 | 15/15 |
| `bailout` | 15/15 | 15/15 | 15/15 | 15/15 | 15/15 |

*(Remaining 4 out-of-scope fixtures: `iife-inline-ternary.js` dead ternary with throwing IIFE, `obj-mutated-after-if-else.js` and `simple-alias.js` cross-branch alias cycles, and `try-catch.js` `try`/`catch` control flow.)*

## Runtime Execution Parity (v0.4)

```sh
node scripts/run_runtime_parity.mjs
```

Compiles 25 representative components with `./brc compile`, transpiles both the original TSX and the compiled JS/JSX to CommonJS, and executes them against a minimal `react/compiler-runtime` cache shim (`const SENTINEL = Symbol.for("react.memo_cache_sentinel")`, per-component `c(size)` cache arrays) plus lightweight `useState`/`useMemo`/`useCallback`/JSX support. Each fixture runs 3 renders:

1. Initial props — compiled output deep-equals uncompiled output.
2. Identical props — deep-equal and strict `===` reuse of cached JSX/object/callback allocations.
3. Changed props — deep-equal to uncompiled render and a fresh branch allocation.

Coverage spans props, static sentinel JSX, `useMemo`/`useCallback` unwrapping, React-namespaced hooks, objects, arrays, callbacks, conditional/ternary control flow, `.map()` lists, `for`/`for..of`/`while` loops, `useState`, and side-effect call retention (**25/25 passed**).

## Vite Plugin (`vite-plugin-brc`)

Drop the freestanding 91 KB gzipped Blood WASM React Compiler straight into Vite — no Babel, no native binary — with Source Map v3 VLQ mappings for the original TSX/JSX source:

```js
import brc from "vite-plugin-brc";

export default {
  plugins: [brc()],
};
```

`transform()` returns `{ code, map }` where `map` has `version: 3`, `sources`, `sourcesContent`, and non-empty VLQ `mappings`; passthrough files return `null`. Validate with:

```sh
node vite-plugin-brc/test.mjs
# vite-plugin-brc source map smoke test: PASS (16 mapped lines)
```

## Example App (`examples/vite-react-app`)

A minimal React 19 + Vite app using the local `vite-plugin-brc` package:

- `MemoChild` — auto-memoized child with a stable `view` JSX allocation; with stable props the parent re-renders reuse the cached JSX reference.
- `MemoList` — `useMemo` / `useCallback` unwrapped into cache guards plus a `for` loop list.
- `NoMemoPanel` — sibling component opted out with `"use no memo"` showing live render/allocation counters.

```sh
cd examples/vite-react-app
npm install
npm run build
```

The build keeps `react/compiler-runtime` external and disables minification so the generated bundle visibly imports `{ c } from "react/compiler-runtime"` and contains `const $ = c(N);` cache calls. `examples/vite-react-app/.npmrc` sets `install-links=true` so the local `file:../../vite-plugin-brc` dependency is copied rather than symlinked (keeping `blood check`/`blood test` workspace scanning happy).

## Usage

```sh
# Check, test (including MemFs + std.Tape property tests), bench, build
blood check --all-errors
blood test
blood bench --samples 10
blood build brc.main -o brc --release

# CLI
./brc compile fixtures/01_basic_prop.tsx
./brc compile fixtures/01_basic_prop.tsx --dump-hir
./brc compile fixtures/01_basic_prop.tsx --dump-scopes
./brc compile ./src --out ./dist
./brc bench-corpus bench/corpus

# WebAssembly (requires wasm-ld, e.g. from rustup or `brew install lld`)
BLOOD_WASM_LD=/path/to/wasm-ld \
  blood build brc_wasm --target wasm32-unknown-unknown --emit cdylib --opt z -o playground/brc.wasm

# 100-fixture official React Compiler parity harness
python3 scripts/fetch_official_fixtures.py
python3 scripts/run_parity.py

# Runtime execution parity + Vite plugin source map smoke test
node scripts/run_runtime_parity.mjs
node vite-plugin-brc/test.mjs

# Static 3-pane playground
python3 -m http.server -d playground 8080
```

## Scope & Limitations

`brc` v0.4 implements the core React Compiler pipeline (**96/100** official Meta fixtures, **25/25** runtime execution parity fixtures) for modern TSX/JSX components and hooks, including React Compiler `"use memo"` / `"use no memo"` directive prologues. Current boundaries relative to `babel-plugin-react-compiler`:

- **`useMemo` / `useCallback` unwrapping**: Bare and `React.`-namespaced `useCallback(fn, deps)` and single-expression / single-return `useMemo(() => ..., deps)` calls are unwrapped directly into reactive scopes and `$[i]` cache slots (dropping `deps`). Calls with omitted `deps`, multiple returns, or inner control flow safely remain wrapped.
- **Loop-body memoization**: `for`, `for..of`, and `while` loops lower into explicit `Header -> Body -> Latch -> Exit` CFG blocks with SSA `Phi` nodes. Loop blocks are marked non-splittable, and allocating or accumulator-mutating loops (including nested loops) are lifted with their accumulator declaration into one enclosing reactive scope.
- **Alias & effect analysis**: Reactivity and mutability inference is intraprocedural and conservative — it validates Rules of React (ref.current reads, const/global reassignments, hook/prop/state mutations), but does not yet perform full cross-branch alias-cycle tracking or custom library purity annotations.
- **Inline callback bodies**: Arrow function bodies inside reactive scopes emit with lightweight token-level TS stripping; complex inline TS syntax (e.g. nested destructured parameter type annotations inside inline arrows) is not yet fully lowered through HIR.
- **Directives**: File-level `"use no memo"` passes the source through unchanged; function-level `"use no memo"` TS-strips and emits that declaration while siblings compile; `"use memo"` forces compilation and emits the directive before `const $ = _c(N);`. Directives are only recognized in the leading directive prologue.
- **JS/TS coverage**: Covers the standard component/hook subset, not full ECMAScript/TypeScript (classes, generators, decorators, regex literals, tagged templates, `try`/`switch` statements).
- **Vite source maps**: Line-level VLQ mappings anchor generated lines to matching original lines/tokens with monotonic fallback to the preceding source line; column mappings are zero-offset.

## License

MIT
