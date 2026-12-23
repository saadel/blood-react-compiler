# blood-react-compiler (`brc`)

A pure-Blood vertical slice of the React Compiler (auto-memoizing TSX/JSX compiler), built with zero `unsafe` and zero C/FFI dependencies in the core compiler.

Compiles to a **910 KB native binary** and a **236 KB WebAssembly module (80 KB gzipped, zero host imports)** with a live 3-pane browser playground (`playground/index.html`).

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
| **`brc`** (Blood 0.0.19, `--release`) | Scoped auto-memoizing TSX/JSX compiler (parse + HIR/SSA + scopes + codegen) | **21.4** | 0.036 | 28,057 files/s (56.5 MB/s) | 5.0 MiB | **910 KB** binary / **80 KB gz** WASM |

Raw 3-run totals (ms):
- `babel-plugin-react-compiler`: `5523.6`, `5528.1`, `5509.3` (600 ok, 0 errors, 400 memoized)
- `oxc-transform-react`: `33.2`, `20.3`, `18.5` (600 ok, 0 errors)
- `brc`: `21.7`, `21.3`, `21.4` (600 ok, 3,000 scopes, 23,600 cache slots, 0 bailouts)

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

# Static 3-pane playground
python3 -m http.server -d playground 8080
```

## Scope & Limitations

This is an honest v1 vertical slice focused on the core React Compiler architecture, not a drop-in replacement for `babel-plugin-react-compiler`:

- **`useMemo` / `useCallback` preservation**: Existing `useMemo`/`useCallback` calls are kept intact (with their dependencies and callbacks memoized in reactive scopes) rather than unwrapped into raw cache slots.
- **Loop-body components**: Components containing `for`/`while` loops are parsed and verified in HIR/SSA, then emitted as TS-stripped passthrough without inner-loop memoization.
- **Alias & effect analysis**: Reactivity and mutability inference is intraprocedural and conservative — it does not yet perform full Babel-level escape/alias tracking or custom library purity annotations.
- **Inline callback bodies**: Arrow function bodies inside reactive scopes emit with lightweight token-level TS stripping; complex inline TS syntax (e.g. nested destructured parameter type annotations inside inline arrows) is not yet fully lowered through HIR.
- **JS/TS coverage**: Covers the standard component/hook subset, not full ECMAScript/TypeScript (classes, generators, decorators, regex literals, tagged templates).

## License

MIT
