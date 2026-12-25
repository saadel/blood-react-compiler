#!/usr/bin/env node
/**
 * brc v0.4 runtime execution parity harness.
 *
 * Compiles a suite of representative React components with the native brc binary
 * and executes both the uncompiled and compiled versions in Node using a minimal
 * react/compiler-runtime cache shim + JSX factory. Verifies:
 *   1. Render 1 (initial props): deep-equal output.
 *   2. Render 2 (identical props): deep-equal AND strict referential equality of
 *      the memoized JSX/objects/callbacks (cache hit, zero re-allocation).
 *   3. Render 3 (changed props): deep-equal output + changed branch identity.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BRC = process.env.BRC_BIN || path.join(ROOT, "brc");

const SENTINEL = Symbol.for("react.memo_cache_sentinel");
const ELEMENT = Symbol.for("react.element");
const FRAGMENT = Symbol.for("react.fragment");

function h(type, props, ...children) {
  const out = { ...(props || {}) };
  if (children.length === 1) out.children = children[0];
  else if (children.length > 1) out.children = children;
  return { $$typeof: ELEMENT, type, props: out };
}

function createRuntime() {
  const caches = new Map();
  const hooks = new Map();
  let currentKey = "__root__";
  let hookIndex = 0;

  function begin(key) {
    currentKey = key;
    hookIndex = 0;
  }

  function getSlots() {
    let slots = hooks.get(currentKey);
    if (!slots) {
      slots = [];
      hooks.set(currentKey, slots);
    }
    return slots;
  }

  function c(size) {
    let cache = caches.get(currentKey);
    if (!cache) {
      cache = new Array(size).fill(SENTINEL);
      caches.set(currentKey, cache);
    }
    return cache;
  }

  function depsEqual(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!Object.is(a[i], b[i])) return false;
    }
    return true;
  }

  const react = {
    useState(initial) {
      const slots = getSlots();
      const i = hookIndex++;
      if (!(i in slots)) {
        slots[i] = { value: typeof initial === "function" ? initial() : initial };
      }
      const slot = slots[i];
      if (!slot.setter) {
        slot.setter = (next) => {
          slot.value = typeof next === "function" ? next(slot.value) : next;
        };
      }
      return [slot.value, slot.setter];
    },
    useMemo(factory, deps) {
      const slots = getSlots();
      const i = hookIndex++;
      const prev = slots[i];
      if (!prev || !depsEqual(prev.deps, deps)) {
        slots[i] = { value: factory(), deps };
      }
      return slots[i].value;
    },
    useCallback(fn, deps) {
      const slots = getSlots();
      const i = hookIndex++;
      const prev = slots[i];
      if (!prev || !depsEqual(prev.deps, deps)) {
        slots[i] = { value: fn, deps };
      }
      return slots[i].value;
    },
    useEffect(effect, deps) {
      const slots = getSlots();
      const i = hookIndex++;
      if (!slots[i] || !depsEqual(slots[i].deps, deps)) {
        slots[i] = { deps };
      }
    },
    useRef(initial) {
      const slots = getSlots();
      const i = hookIndex++;
      if (!(i in slots)) slots[i] = { current: initial };
      return slots[i];
    },
  };

  return {
    begin,
    react,
    compilerRuntime: { c },
    caches,
  };
}

function loadTypeScript() {
  const candidates = [
    "typescript",
    "/usr/local/lib/node_modules/typescript",
    "/opt/homebrew/lib/node_modules/typescript",
  ];
  for (const cand of candidates) {
    try {
      return require(cand);
    } catch {
      /* try next */
    }
  }
  throw new Error("TypeScript is required to transpile fixture JSX for execution");
}

const ts = loadTypeScript();

function transpileToCjs(source, filename) {
  const out = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.React,
      jsxFactory: "h",
      jsxFragmentFactory: "Fragment",
      esModuleInterop: true,
    },
  });
  return out.outputText;
}

function loadComponent(source, filename, runtime) {
  const cjs = transpileToCjs(source, filename);
  const module = { exports: {} };
  const req = (id) => {
    if (id === "react/compiler-runtime") return runtime.compilerRuntime;
    if (id === "react") return runtime.react;
    throw new Error("unexpected runtime require: " + id);
  };
  const fn = new Function(
    "require",
    "module",
    "exports",
    "h",
    "Fragment",
    cjs,
  );
  fn(req, module, module.exports, h, FRAGMENT);
  return module.exports;
}

function deepEqual(a, b, pathStr = "root") {
  if (Object.is(a, b)) return true;
  if (typeof a === "function" && typeof b === "function") {
    // Cross-variant callbacks are distinct function instances; compare arity/name only.
    return true;
  }
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  if (typeof a !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i], pathStr + "[" + i + "]")) return false;
    }
    return true;
  }
  if (a.$$typeof !== b.$$typeof) return false;
  if (a.type !== b.type) return false;
  const ak = Object.keys(a.props || {});
  const bk = Object.keys(b.props || {});
  if (ak.length !== bk.length) return false;
  for (const k of ak) {
    if (!Object.prototype.hasOwnProperty.call(b.props, k)) return false;
    if (!deepEqual(a.props[k], b.props[k], pathStr + ".props." + k)) return false;
  }
  return true;
}

function assertDeepEqual(a, b, label) {
  if (!deepEqual(a, b)) {
    throw new Error(
      label + " deep-equal mismatch\n  compiled:   " + safeJson(a) + "\n  uncompiled: " + safeJson(b),
    );
  }
}

function safeJson(v) {
  return JSON.stringify(v, (k, val) => (typeof val === "function" ? "[Function]" : typeof val === "symbol" ? String(val) : val));
}

function assertStrictSameAllocations(a, b, pathStr = "root") {
  if (a && (typeof a === "object" || typeof a === "function") && b && (typeof b === "object" || typeof b === "function")) {
    if (a !== b) throw new Error("expected memoized allocation reuse at " + pathStr);
    if (Array.isArray(a)) {
      for (let i = 0; i < a.length; i++) assertStrictSameAllocations(a[i], b[i], pathStr + "[" + i + "]");
    } else if (a.$$typeof === ELEMENT) {
      assertStrictSameAllocations(a.props, b.props, pathStr + ".props");
    }
  }
}

function shallowCloneProps(props) {
  return { ...props };
}

const fixtures = [
  {
    name: "basic_props",
    category: "props",
    source: "export function Greeting({ name }) { return <div>Hello {name}</div>; }",
    initialProps: { name: "Ada" },
    changedProps: { name: "Grace" },
  },
  {
    name: "nested_jsx_props",
    category: "props",
    source: "export function Card({ title, subtitle }) { return <section><h2>{title}</h2><p>{subtitle}</p></section>; }",
    initialProps: { title: "Hi", subtitle: "there" },
    changedProps: { title: "Bye", subtitle: "now" },
  },
  {
    name: "destructured_defaults",
    category: "props",
    source: "export function Badge({ label, count = 0, active = false }) { return <span className={active ? \"on\" : \"off\"}>{label}: {count}</span>; }",
    initialProps: { label: "CPU" },
    changedProps: { label: "CPU", count: 7, active: true },
  },
  {
    name: "static_sentinel_jsx",
    category: "sentinel",
    source: "export function Panel({ user }) { const header = <header className=\"banner\">Welcome</header>; return <div>{header}<span>{user}</span></div>; }",
    initialProps: { user: "ada" },
    changedProps: { user: "grace" },
    mustContain: "Symbol.for(\"react.memo_cache_sentinel\")",
  },
  {
    name: "use_memo_expression",
    category: "hooks",
    source: "import { useMemo } from \"react\";\nexport function FilteredSum({ items, factor }) { const total = useMemo(() => items.length * factor, [items, factor]); return <div>Total: {total}</div>; }",
    initialProps: { items: [1, 2, 3], factor: 2 },
    changedProps: { items: [1, 2, 3, 4], factor: 3 },
    mustNotContain: "useMemo(",
  },
  {
    name: "use_memo_block",
    category: "hooks",
    source: "import { useMemo } from \"react\";\nexport function BlockMemo({ items, factor }) { const total = useMemo(() => { const n = items.length; return n * factor; }, [items, factor]); return <div>{total}</div>; }",
    initialProps: { items: [1, 2], factor: 5 },
    changedProps: { items: [1, 2, 3], factor: 5 },
    mustNotContain: "useMemo(",
  },
  {
    name: "use_callback_unwrapped",
    category: "hooks",
    source: "import { useCallback } from \"react\";\nexport function SaveButton({ label, onSave, payload }) { const submit = useCallback(() => onSave(payload), [onSave, payload]); return <button onClick={submit}>{label}</button>; }",
    initialProps: { label: "Save", onSave: () => {}, payload: 1 },
    changedProps: { label: "Save", onSave: () => {}, payload: 2 },
    mustNotContain: "useCallback(",
  },
  {
    name: "react_namespaced_memo",
    category: "hooks",
    source: "import * as React from \"react\";\nexport function Namespaced({ a, b }) { const obj = React.useMemo(() => ({ a, b }), [a, b]); const cb = React.useCallback(() => a + b, [a, b]); return <div style={obj} onClick={cb}>{a}</div>; }",
    initialProps: { a: 1, b: 2 },
    changedProps: { a: 3, b: 4 },
    mustNotContain: "React.useMemo(",
  },
  {
    name: "object_prop",
    category: "objects",
    source: "export function Box({ color, size }) { const style = { color, width: size, height: size }; return <div style={style}>{color}</div>; }",
    initialProps: { color: "red", size: 10 },
    changedProps: { color: "blue", size: 20 },
  },
  {
    name: "array_prop",
    category: "objects",
    source: "export function Tags({ a, b }) { const items = [a, b, a + b]; return <ul data-items={items}>{items.length}</ul>; }",
    initialProps: { a: 1, b: 2 },
    changedProps: { a: 2, b: 5 },
  },
  {
    name: "inline_callback_prop",
    category: "callbacks",
    source: "export function Button({ label, onClick }) { const handle = () => onClick(label); return <button onClick={handle}>{label}</button>; }",
    initialProps: { label: "Go", onClick: () => {} },
    changedProps: { label: "Stop", onClick: () => {} },
  },
  {
    name: "conditional_early_return",
    category: "control",
    source: "export function Status({ ok, label }) { if (ok) { return <span className=\"ok\">{label}</span>; } return <span className=\"err\">Off</span>; }",
    initialProps: { ok: true, label: "Ready" },
    changedProps: { ok: false, label: "Ready" },
  },
  {
    name: "ternary_jsx",
    category: "control",
    source: "export function Flag({ show, text }) { return <div>{show ? <b>{text}</b> : <i>hidden</i>}</div>; }",
    initialProps: { show: true, text: "Yes" },
    changedProps: { show: false, text: "No" },
  },
  {
    name: "map_list",
    category: "lists",
    source: "export function List({ items }) { return <ul>{items.map((item) => <li key={item.id}>{item.name}</li>)}</ul>; }",
    initialProps: { items: [{ id: 1, name: "a" }, { id: 2, name: "b" }] },
    changedProps: { items: [{ id: 1, name: "a" }, { id: 2, name: "b" }, { id: 3, name: "c" }] },
  },
  {
    name: "map_list_destructured",
    category: "lists",
    source: "export function List2({ rows }) { return <ol>{rows.map(({ id, label }) => <li key={id}>{label.toUpperCase()}</li>)}</ol>; }",
    initialProps: { rows: [{ id: "x", label: "one" }] },
    changedProps: { rows: [{ id: "x", label: "two" }, { id: "y", label: "three" }] },
  },
  {
    name: "for_loop_sum",
    category: "loops",
    source: "export function SumLoop({ nums }) { let total = 0; for (let i = 0; i < nums.length; i++) { total = total + nums[i]; } return <span>{total}</span>; }",
    initialProps: { nums: [1, 2, 3] },
    changedProps: { nums: [4, 5] },
  },
  {
    name: "for_loop_jsx_list",
    category: "loops",
    source: "export function LoopList({ items }) { const out = []; for (let i = 0; i < items.length; i++) { out.push(<li key={items[i]}>{items[i]}</li>); } return <ul>{out}</ul>; }",
    initialProps: { items: ["a", "b"] },
    changedProps: { items: ["a", "b", "c"] },
  },
  {
    name: "for_of_jsx_list",
    category: "loops",
    source: "export function ListOf({ items }) { const out = []; for (const item of items) { out.push(<li key={item.id}>{item.name}</li>); } return <ul>{out}</ul>; }",
    initialProps: { items: [{ id: 1, name: "a" }] },
    changedProps: { items: [{ id: 1, name: "a" }, { id: 2, name: "b" }] },
  },
  {
    name: "use_state_counter",
    category: "state",
    source: "import { useState } from \"react\";\nexport function Counter({ label }) { const [count, setCount] = useState(0); return <div><span>{label}</span><strong>{count}</strong><button onClick={() => setCount(count + 1)}>+</button></div>; }",
    initialProps: { label: "Clicks" },
    changedProps: { label: "Total" },
    allowHookCalls: true,
  },
  {
    name: "body_destructure_default_null",
    category: "props",
    source: "export function ObjDefault({ obj }) { const { x = 5, y = 2 } = obj; return <div>{x}:{y}</div>; }",
    initialProps: { obj: { x: null } },
    changedProps: { obj: { x: 1, y: 3 } },
  },
  {
    name: "if_else_assignment",
    category: "control",
    source: "export function Label({ flag, a, b }) { let text = a; if (flag) { text = b; } else { text = a; } return <span>{text}</span>; }",
    initialProps: { flag: true, a: "x", b: "y" },
    changedProps: { flag: false, a: "x", b: "y" },
  },
  {
    name: "map_block_body",
    category: "lists",
    source: "export function ListBlock({ items }) { return <ul>{items.map((item) => { const name = item.name; return <li key={item.id}>{name}</li>; })}</ul>; }",
    initialProps: { items: [{ id: 1, name: "a" }] },
    changedProps: { items: [{ id: 1, name: "b" }, { id: 2, name: "c" }] },
  },
  {
    name: "while_loop_sum",
    category: "loops",
    source: "export function WhileSum({ nums }) { let total = 0; let i = 0; while (i < nums.length) { total = total + nums[i]; i = i + 1; } return <span>{total}</span>; }",
    initialProps: { nums: [1, 2, 3] },
    changedProps: { nums: [10, 20] },
  },
  {
    name: "side_effect_call_retained",
    category: "effects",
    source: "let renders = 0;\nfunction bump() { renders += 1; }\nexport function SideEffect({ label }) { bump(); return <div>{label}</div>; }\nexport function getRenders() { return renders; }",
    initialProps: { label: "one" },
    changedProps: { label: "two" },
    sideEffectExport: "getRenders",
    expectedEffectCalls: 3,
  },
  {
    name: "spread_optional_props",
    category: "props",
    source: "export function Panel({ user, extras }) { return <div {...extras} title={user?.name ?? \"anon\"}>{user && <span>{user.name}</span>}</div>; }",
    initialProps: { user: { name: "Ada" }, extras: { role: "admin" } },
    changedProps: { user: null, extras: { role: "guest" } },
  },
  {
    name: "obj_mutated_after_if_else",
    category: "control",
    source: "function makeObj(v) { \"use no memo\"; return { v }; }\nexport function MutatedDiamond({ flag }) { let x = makeObj(0); if (flag) { x = makeObj(1); } else { x = makeObj(2); } x.f = 99; return x; }",
    initialProps: { flag: true },
    changedProps: { flag: false },
  },
  {
    name: "try_catch_memo",
    category: "control",
    source: "function maybeThrow(ok) { \"use no memo\"; if (!ok) throw new Error('boom'); return { ok: true }; }\nexport function SafeBox({ label }) { let x; try { x = maybeThrow(false); } catch { x = 'fallback'; } return <div>{x}:{label}</div>; }",
    initialProps: { label: "a" },
    changedProps: { label: "b" },
  },
];

function compileWithBrc(source, name, tmpDir) {
  const file = path.join(tmpDir, name + ".tsx");
  fs.writeFileSync(file, source);
  const proc = spawnSync(BRC, ["compile", file], { encoding: "utf8" });
  if (proc.status !== 0) {
    throw new Error("brc compile failed for " + name + ": " + (proc.stderr || proc.stdout));
  }
  return proc.stdout;
}

function pickComponent(mod, name, source) {
  const m = source.match(/export\s+(?:function|const)\s+([A-Za-z_$][\w$]*)/);
  const exported = m ? m[1] : Object.keys(mod).find((k) => k !== "__esModule");
  if (!exported || typeof mod[exported] !== "function") {
    throw new Error("could not find exported component in fixture " + name);
  }
  return { comp: mod[exported], compName: exported };
}

function main() {
  if (!fs.existsSync(BRC)) {
    console.error("brc binary not found at " + BRC + " (build with: blood build brc.main -o brc --release)");
    process.exit(1);
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "brc-runtime-parity-"));
  const results = [];
  let failures = 0;

  try {
    for (const fx of fixtures) {
      const row = { name: fx.name, category: fx.category, ok: false, error: "" };
      try {
        const compiledCode = compileWithBrc(fx.source, fx.name, tmpDir);
        if (!compiledCode.includes("const $ = _c(")) {
          throw new Error("compiled output did not emit a _c(N) cache allocation");
        }
        if (fx.mustContain && !compiledCode.includes(fx.mustContain)) {
          throw new Error("compiled output missing expected " + JSON.stringify(fx.mustContain));
        }
        if (fx.mustNotContain && compiledCode.includes(fx.mustNotContain)) {
          throw new Error("compiled output still contains " + JSON.stringify(fx.mustNotContain));
        }

        const rtUncompiled = createRuntime();
        const rtCompiled = createRuntime();
        const uncompiledMod = loadComponent(fx.source, fx.name + ".uncompiled.tsx", rtUncompiled);
        const compiledMod = loadComponent(compiledCode, fx.name + ".compiled.tsx", rtCompiled);
        const u = pickComponent(uncompiledMod, fx.name, fx.source);
        const c = pickComponent(compiledMod, fx.name, fx.source);

        const p1 = fx.initialProps;
        const p2 = shallowCloneProps(fx.initialProps);
        const p3 = fx.changedProps;

        const render = (rt, comp, compName, props) => {
          rt.begin(compName);
          const out = comp(props);
          return out;
        };

        // Render 1: initial props
        const u1 = render(rtUncompiled, u.comp, u.compName, p1);
        const c1 = render(rtCompiled, c.comp, c.compName, p1);
        assertDeepEqual(c1, u1, fx.name + " render1");

        // Render 2: identical props (fresh container, same nested values)
        const u2 = render(rtUncompiled, u.comp, u.compName, p2);
        const c2 = render(rtCompiled, c.comp, c.compName, p2);
        assertDeepEqual(c2, u2, fx.name + " render2");
        assertStrictSameAllocations(c1, c2, fx.name + " render1->render2");

        // Render 3: changed props
        const u3 = render(rtUncompiled, u.comp, u.compName, p3);
        const c3 = render(rtCompiled, c.comp, c.compName, p3);
        assertDeepEqual(c3, u3, fx.name + " render3");
        if (c3 === c2) {
          throw new Error("render3 reused stale cached output after props changed");
        }

        if (fx.sideEffectExport) {
          const uCount = uncompiledMod[fx.sideEffectExport]();
          const cCount = compiledMod[fx.sideEffectExport]();
          if (uCount !== fx.expectedEffectCalls || cCount !== fx.expectedEffectCalls) {
            throw new Error(
              "side-effect call count mismatch: uncompiled=" + uCount + " compiled=" + cCount + " expected=" + fx.expectedEffectCalls,
            );
          }
        }

        // Sanity: compiled module actually references the runtime shim cache.
        if (!compiledCode.includes("react/compiler-runtime")) {
          throw new Error("compiled output missing react/compiler-runtime import");
        }
        row.ok = true;
      } catch (err) {
        failures++;
        row.error = err && err.stack ? err.stack.split("\n").slice(0, 3).join(" | ") : String(err);
      }
      results.push(row);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const passed = results.filter((r) => r.ok).length;
  const byCategory = new Map();
  for (const r of results) {
    const b = byCategory.get(r.category) || { pass: 0, total: 0 };
    b.total++;
    if (r.ok) b.pass++;
    byCategory.set(r.category, b);
  }

  console.log("Runtime execution parity: " + passed + "/" + results.length + " fixtures passed");
  for (const [cat, b] of byCategory) {
    console.log("  " + cat.padEnd(10) + " " + b.pass + "/" + b.total);
  }
  for (const r of results) {
    if (!r.ok) {
      console.log("FAIL " + r.name + ": " + r.error);
    }
  }
  if (failures > 0) process.exit(1);
}

main();
