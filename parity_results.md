# Official React Compiler Parity Results (`brc` v0.5)

Tested against **200 real fixtures** from `facebook/react` (`compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler/`).

## Summary

| Check | Passing | Total | Rate |
|---|---:|---:|---:|
| **All 4 checks** | **200** | 200 | 100.0% |
| 1. Decision parity (`## Error` vs `## Code`) | 200 | 200 | 100.0% |
| 2. Valid JS/JSX (TypeScript parser) | 200 | 200 | 100.0% |
| 3. IR invariants (`verify_ssa` + `verify_cache_slots`) | 200 | 200 | 100.0% |
| 4. Memoization (`const $ = _c(N)` on non-bailouts) | 170 | 170 | 100.0% |

## By Bucket

| Bucket | All 4 | Decision | Valid JS | IR | Memo |
|---|---:|---:|---:|---:|---:|
| `core` | 60/60 | 60/60 | 60/60 | 60/60 | 60/60 |
| `hooks` | 40/40 | 40/40 | 40/40 | 40/40 | 40/40 |
| `control_flow` | 40/40 | 40/40 | 40/40 | 40/40 | 40/40 |
| `alloc_scope` | 30/30 | 30/30 | 30/30 | 30/30 | 30/30 |
| `bailout` | 30/30 | 30/30 | 30/30 | 30/30 | 30/30 |

## Per-Fixture Results

| Bucket | Fixture | Expected | Dec | JS | IR | Memo | Notes |
|---|---|---|:---:|:---:|:---:|:---:|---|
| `alloc_scope` | `array-at-closure.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `array-expression-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `array-join.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `array-spread-later-mutated.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `array-spread-mutable-iterator.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `call-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `computed-call-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `escape-analysis-jsx-child.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-bracket-in-text.jsx` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-empty-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-fragment.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-freeze.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-html-entity.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-local-memberexpr-tag.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-local-tag-in-lambda.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-lowercase-memberexpr.jsx` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-member-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-memberexpr-tag-in-lambda.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-namespaced-name.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-preserve-escape-character.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-preserve-whitespace.tsx` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `jsx-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `mutation-within-jsx.tsx` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `new-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `nonmutated-spread-props-jsx.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `nonmutated-spread-props.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `object-literal-spread-element.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `property-call-spread.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `ssa-call-jsx-2.js` | code | PASS | PASS | PASS | PASS |  |
| `alloc_scope` | `ssa-call-jsx.js` | code | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.assign-global-in-jsx-children.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.assign-ref-in-effect-hint.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.conditional-hook-unknown-hook-react-namespace.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.conditional-hooks-as-method-call.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.default-param-accesses-local.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.dont-hoist-inline-reference.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.hook-property-load-local-hook.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.hook-ref-value.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-array-push-frozen.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-assign-hook-to-local.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-eval-unsupported.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-mutate-after-freeze.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-mutate-context.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-mutation-in-closure.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-pass-hook-as-call-arg.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-pass-hook-as-prop.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-reassign-const.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.invalid-setState-in-useMemo.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.modify-state-2.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.modify-state.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.modify-useReducer-state.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-function-property.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-hook-argument.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-property-from-global.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.mutate-props.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.propertyload-hook.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.reassign-global-fn-arg.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.reassignment-to-global.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.ref-optional.js` | error | PASS | PASS | PASS | PASS |  |
| `bailout` | `error.store-property-in-global.js` | error | PASS | PASS | PASS | PASS |  |
| `control_flow` | `array-map-frozen-array-noAlias.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `array-map-frozen-array.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `dce-loop.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-logical.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-loop-counter-memoization.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-loop-let-undefined-decl.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-loop-with-value-block-initializer.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-break.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-conditional-break.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-continue.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-destructure.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-immutable-collection.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-mutate.tsx` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `for-of-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `iife-inline-ternary.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `inverted-if-else.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `jsx-ternary-local-variable.tsx` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `loop-unused-let.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `mixedreadonly-mutating-map.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `obj-literal-cached-in-if-else.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `obj-literal-mutated-after-if-else.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `obj-mutated-after-if-else-with-alias.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `obj-mutated-after-if-else.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `object-literal-method-in-ternary-test.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `optional-call-chain-in-ternary.ts` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `repro-for-loop-in-try.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `repro-for-of-in-try.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-for-of.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-if-else.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-renaming-ternary-destruction.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-renaming-ternary-with-mutation.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-renaming-ternary.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ssa-switch.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `switch.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ternary-assignment-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `ternary-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `try-catch-ternary-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `unused-logical.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `weakmap-constructor.js` | code | PASS | PASS | PASS | PASS |  |
| `control_flow` | `while-logical.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `alias-while.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `await.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `call.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `complex-while.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `component.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `console-readonly.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `constructor.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `controlled-input.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `dce-unused-const.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `delete-property.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `dependencies.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `destructuring.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `do-while-break.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `do-while-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `dominator.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `early-return.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `extend-scopes-if.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `for-return.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `globals-Boolean.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `globals-Number.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `globals-String.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `hir_loc_diff.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `independent.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `interdependent.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `inverted-if.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `issue852.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `method-call.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `multi-directive.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `optional-call.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `outlined-helper.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `react-namespace.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `reassignment.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ref-in-effect.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `regexp-literal.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `repro-hoisting.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `round2_loc_diff.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `simple-alias.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `simple-scope.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `simple.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-for.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-leave-case.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-property.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-reassign.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-renaming.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-return.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-shadowing.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-simple-phi.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-single-if.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-throw.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `ssa-while.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `store-via-call.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `store-via-new.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `target-flag.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `timers.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `trivial.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `try-catch.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `type-field-load.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `while-break.js` | code | PASS | PASS | PASS | PASS |  |
| `core` | `while-property.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `aliased_usememo.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `allow-global-mutation-unused-usecallback.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `consecutive-use-memo.ts` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `drop-methodcall-usecallback.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `drop-methodcall-usememo.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `flatten-scopes-with-methodcall-hook.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `function-expression-maybe-mutates-hook-return-value.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `globals-dont-resolve-local-useState.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-call-freezes-captured-memberexpr.tsx` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-call.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-inside-logical-expression.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-noAlias.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-property-load-local.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hook-ref-callback.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hooks-freeze-arguments.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hooks-freeze-possibly-mutable-arguments.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `hooks-with-React-namespace.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `nested-scopes-hook-call.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `nonmutated-spread-hook-return.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `object-method-shorthand-hook-dep.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `reassign-global-hook-arg.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `repro-dont-memoize-array-with-capturing-map-after-hook.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `repro-dont-memoize-array-with-mutable-map-after-hook.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `repro-memoize-array-with-immutable-map-after-hook.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `repro-useMemo-if-else-both-early-return.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `resolve-react-hooks-based-on-import-name.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `skip-useMemoCache.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `tagged-template-in-hook.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `unknown-hooks-do-not-assert.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `use-effect-cleanup-reassigns.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `use-memo-simple.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useCallback-set-ref-nested-property.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-arg-memoized.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-external-mutate.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-global-pruned.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-method-call.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-namespace-pruned.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useEffect-snap-test.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useMemo-inlining-block-return.js` | code | PASS | PASS | PASS | PASS |  |
| `hooks` | `useMemo-simple.js` | code | PASS | PASS | PASS | PASS |  |
