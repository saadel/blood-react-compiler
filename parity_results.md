# Official React Compiler Parity Results (`brc` v0.2)

Tested against **100 real fixtures** from `facebook/react` (`compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler/`).

## Summary

| Check | Passing | Total | Rate |
|---|---:|---:|---:|
| **All 4 checks** | **58** | 100 | 58.0% |
| 1. Decision parity (`## Error` vs `## Code`) | 92 | 100 | 92.0% |
| 2. Valid JS/JSX (TypeScript parser) | 100 | 100 | 100.0% |
| 3. IR invariants (`verify_ssa` + `verify_cache_slots`) | 100 | 100 | 100.0% |
| 4. Memoization (`const $ = _c(N)` on non-bailouts) | 51 | 85 | 60.0% |

## By Bucket

| Bucket | All 4 | Decision | Valid JS | IR | Memo |
|---|---:|---:|---:|---:|---:|
| `core` | 8/30 | 30/30 | 30/30 | 30/30 | 8/30 |
| `hooks` | 18/20 | 20/20 | 20/20 | 20/20 | 18/20 |
| `control_flow` | 13/20 | 20/20 | 20/20 | 20/20 | 13/20 |
| `alloc_scope` | 12/15 | 15/15 | 15/15 | 15/15 | 12/15 |
| `bailout` | 7/15 | 7/15 | 15/15 | 15/15 | 15/15 |

## Per-Fixture Results

| Bucket | Fixture | Expected | Dec | JS | IR | Memo | Notes |
|---|---|---|:---:|:---:|:---:|:---:|---|
| `alloc_scope` | `array-at-closure.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `array-expression-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `call-spread.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `alloc_scope` | `computed-call-spread.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `alloc_scope` | `jsx-bracket-in-text.jsx` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-empty-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-fragment.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-freeze.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-html-entity.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-member-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-namespaced-name.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `new-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `property-call-spread.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `alloc_scope` | `ssa-call-jsx-2.js` | code | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.conditional-hook-unknown-hook-react-namespace.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.conditional-hooks-as-method-call.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.hook-ref-value.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.invalid-eval-unsupported.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-mutate-context.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.invalid-reassign-const.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.modify-state-2.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.modify-state.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.modify-useReducer-state.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-hook-argument.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-props.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.propertyload-hook.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.reassign-global-fn-arg.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.reassignment-to-global.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `bailout` | `error.ref-optional.js` | error | FAIL | PASS | PASS | PASS | missed bailout |
| `control_flow` | `array-map-frozen-array.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `dce-loop.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `for-loop-let-undefined-decl.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `for-of-break.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-conditional-break.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-continue.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-destructure.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-mutate.tsx` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `iife-inline-ternary.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `inverted-if-else.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `obj-mutated-after-if-else.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `repro-for-loop-in-try.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `repro-for-of-in-try.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-for-of.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `ssa-if-else.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `ssa-renaming-ternary.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `switch.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ternary-expression.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `control_flow` | `weakmap-constructor.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `alias-while.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `await.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `call.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `component.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `constructor.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `dependencies.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `dominator.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `early-return.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `for-return.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `hir_loc_diff.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `independent.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `inverted-if.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `issue852.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `method-call.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `reassignment.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `simple-alias.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `simple-scope.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `simple.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-for.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-property.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-reassign.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-return.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-simple.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-throw.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `ssa-while.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `target-flag.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `timers.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `trivial.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `try-catch.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `core` | `while-break.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `hooks` | `aliased_usememo.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `allow-global-mutation-unused-usecallback.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `consecutive-use-memo.ts` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `drop-methodcall-usecallback.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `drop-methodcall-usememo.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-call.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-noAlias.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `repro-useMemo-if-else-both-early-return.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `skip-useMemoCache.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `use-effect-cleanup-reassigns.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `use-memo-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useCallback-set-ref-nested-property.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-arg-memoized.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-external-mutate.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-global-pruned.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-method-call.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-namespace-pruned.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-snap-test.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useMemo-inlining-block-return.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
| `hooks` | `useMemo-simple.js` | code | PASS | PASS | PASS | FAIL | no _c(N) emitted |
