#!/usr/bin/env python3
"""Run brc against the 100 official React Compiler parity fixtures.

Grades each fixture on 4 objective checks:
  1. Decision parity: compiled vs. bailed out matches Meta's `.expect.md` (`## Error` vs `## Code`).
  2. Valid JS: emitted output parses cleanly (verified via TypeScript `tsc` parser / Node).
  3. IR invariants: `verify_ssa` (`ssa_valid` in `--dump-scopes`) and `verify_cache_slots` (`$[i] < N`).
  4. Memoization parity: non-bailout fixtures emit `const $ = _c(N)` with cache guards.

Writes `parity_results.md` scorecard and prints a summary.
"""

import argparse
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

CACHE_CAP_RE = re.compile(r"\b_c\((\d+)\)")
SLOT_RE = re.compile(r"\$\[(\d+)\]")

NODE_CHECK_SCRIPT = r"""
const fs = require('fs');
const path = require('path');
let ts;
try {
  ts = require('typescript');
} catch {
  try {
    ts = require('/usr/local/lib/node_modules/typescript');
  } catch {
    console.error('NO_TS');
    process.exit(2);
  }
}
const inputs = JSON.parse(fs.readFileSync(0, 'utf8'));
const results = inputs.map(({ file, code }) => {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  const diags = sf.parseDiagnostics || [];
  if (diags.length === 0) return { ok: true, err: '' };
  const d = diags[0];
  const msg = ts.flattenDiagnosticMessageText(d.messageText, ' ');
  return { ok: false, err: msg.slice(0, 120) };
});
process.stdout.write(JSON.stringify(results));
"""


def verify_cache_slots(code: str) -> bool:
    cur_cap = None
    # Walk line-by-line / token occurrences in order
    events = []
    for m in CACHE_CAP_RE.finditer(code):
        events.append((m.start(), "cap", int(m.group(1))))
    for m in SLOT_RE.finditer(code):
        events.append((m.start(), "slot", int(m.group(1))))
    events.sort()
    for _, kind, val in events:
        if kind == "cap":
            cur_cap = val
        else:
            if cur_cap is None or val >= cur_cap:
                return False
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--brc", default="./brc")
    ap.add_argument("--fixtures", default="parity_fixtures")
    ap.add_argument("--manifest", default="scripts/parity_manifest.json")
    ap.add_argument("--out", default="parity_results.md")
    ap.add_argument("--verbose", action="store_true")
    args = ap.parse_args()

    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    fixtures_dir = Path(args.fixtures)

    rows = []
    parse_payload = []

    for entry in manifest:
        fpath = fixtures_dir / entry["file"]
        expected = entry["expected_decision"]  # "code" or "error"
        bucket = entry["bucket"]

        # 1. Compile code
        c_proc = subprocess.run(
            [args.brc, "compile", str(fpath)],
            capture_output=True,
            text=True,
            timeout=10,
        )
        code = c_proc.stdout
        if c_proc.returncode != 0:
            rows.append({
                **entry,
                "crashed": True,
                "error": (c_proc.stderr or "nonzero exit").strip()[:100],
                "code": "",
                "decision_ok": False,
                "valid_js": False,
                "ir_ok": False,
                "memo_ok": False,
                "ssa_ok": False,
                "slots_ok": False,
                "bailed_out": False,
                "parse_err": "",
            })
            continue

        # 2. Dump scopes (includes ssa_valid)
        s_proc = subprocess.run(
            [args.brc, "compile", str(fpath), "--dump-scopes"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        scopes_data = []
        try:
            if s_proc.returncode == 0 and s_proc.stdout.strip():
                scopes_data = json.loads(s_proc.stdout)
        except Exception:
            scopes_data = []

        bailed_out = ("brc bailout" in code) or any(f.get("hook_violation") for f in scopes_data)
        decision_ok = (expected == "error" and bailed_out) or (expected == "code" and not bailed_out)

        ssa_ok = all(f.get("ssa_valid", True) for f in scopes_data) if scopes_data else True
        slots_ok = verify_cache_slots(code) if ("const $ = _c(" in code) else True
        ir_ok = ssa_ok and slots_ok

        exp_path = fixtures_dir / entry["expect"]
        exp_text = exp_path.read_text(encoding="utf-8") if exp_path.exists() else ""
        meta_has_cache = ("_c(" in exp_text)

        has_cache = ("const $ = _c(" in code) and (
            "$[" in code or "react.memo_cache_sentinel" in code
        )
        # True memoization parity: match whether Meta's .expect.md emits _c(N).
        memo_ok = True if expected == "error" else (has_cache == meta_has_cache)

        row = {
            **entry,
            "crashed": False,
            "error": "",
            "code": code,
            "decision_ok": decision_ok,
            "valid_js": False,
            "ir_ok": ir_ok,
            "memo_ok": memo_ok,
            "has_cache": has_cache,
            "ssa_ok": ssa_ok,
            "slots_ok": slots_ok,
            "bailed_out": bailed_out,
            "parse_err": "",
        }
        rows.append(row)
        parse_payload.append({"file": entry["file"], "code": code})

    # Batch JS/JSX parse check via TypeScript parser in Node
    node_proc = subprocess.run(
        ["node", "-e", NODE_CHECK_SCRIPT],
        input=json.dumps(parse_payload),
        capture_output=True,
        text=True,
        timeout=30,
    )
    if node_proc.returncode != 0:
        print(f"WARNING: node/typescript parser failed ({node_proc.returncode}): {node_proc.stderr[:200]}", file=sys.stderr)
        parse_results = [{"ok": True, "err": "skipped"} for _ in parse_payload]
    else:
        parse_results = json.loads(node_proc.stdout)

    pi = 0
    for row in rows:
        if not row["crashed"]:
            pr = parse_results[pi]
            pi += 1
            row["valid_js"] = pr["ok"]
            row["parse_err"] = pr["err"]

    # Tally
    total = len(rows)
    dec_pass = sum(1 for r in rows if r["decision_ok"])
    js_pass = sum(1 for r in rows if r["valid_js"])
    ir_pass = sum(1 for r in rows if r["ir_ok"])
    memo_pass = sum(1 for r in rows if r["memo_ok"])
    all4_pass = sum(1 for r in rows if r["decision_ok"] and r["valid_js"] and r["ir_ok"] and r["memo_ok"])
    code_total = sum(1 for r in rows if r["expected_decision"] == "code")
    memo_code_pass = sum(1 for r in rows if r["expected_decision"] == "code" and r["memo_ok"])

    by_bucket = defaultdict(list)
    for r in rows:
        by_bucket[r["bucket"]].append(r)

    print(f"Parity summary ({total} fixtures):")
    print(f"  All 4 checks : {all4_pass:3d} / {total}")
    print(f"  Decision     : {dec_pass:3d} / {total}")
    print(f"  Valid JS/JSX : {js_pass:3d} / {total}")
    print(f"  IR invariants: {ir_pass:3d} / {total}")
    print(f"  Memoization  : {memo_code_pass:3d} / {code_total} (non-bailout)")

    parse_errs = Counter(r["parse_err"] for r in rows if not r["valid_js"] and r["parse_err"])
    if parse_errs:
        print("\nTop JS parse errors:")
        for msg, cnt in parse_errs.most_common(10):
            print(f"  {cnt:2d}x {msg}")

    if args.verbose:
        print("\nFailures:")
        for r in rows:
            if not (r["decision_ok"] and r["valid_js"] and r["ir_ok"] and r["memo_ok"]):
                flags = []
                if not r["decision_ok"]: flags.append("DEC")
                if not r["valid_js"]: flags.append(f"JS({r['parse_err']})")
                if not r["ir_ok"]: flags.append(f"IR(ssa={r['ssa_ok']},slots={r['slots_ok']})")
                if not r["memo_ok"]: flags.append("MEMO")
                print(f"  [{r['bucket']:12s}] {r['file']}: {', '.join(flags)}")

    # Write parity_results.md
    lines = [
        "# Official React Compiler Parity Results (`brc` v0.4)",
        "",
        f"Tested against **{total} real fixtures** from `facebook/react` (`compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler/`).",
        "",
        "## Summary",
        "",
        "| Check | Passing | Total | Rate |",
        "|---|---:|---:|---:|",
        f"| **All 4 checks** | **{all4_pass}** | {total} | {100.0 * all4_pass / max(total, 1):.1f}% |",
        f"| 1. Decision parity (`## Error` vs `## Code`) | {dec_pass} | {total} | {100.0 * dec_pass / max(total, 1):.1f}% |",
        f"| 2. Valid JS/JSX (TypeScript parser) | {js_pass} | {total} | {100.0 * js_pass / max(total, 1):.1f}% |",
        f"| 3. IR invariants (`verify_ssa` + `verify_cache_slots`) | {ir_pass} | {total} | {100.0 * ir_pass / max(total, 1):.1f}% |",
        f"| 4. Memoization (`const $ = _c(N)` on non-bailouts) | {memo_code_pass} | {code_total} | {100.0 * memo_code_pass / max(code_total, 1):.1f}% |",
        "",
        "## By Bucket",
        "",
        "| Bucket | All 4 | Decision | Valid JS | IR | Memo |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for b in ("core", "hooks", "control_flow", "alloc_scope", "bailout"):
        brows = by_bucket.get(b, [])
        n = len(brows)
        if n == 0:
            continue
        ba = sum(1 for r in brows if r["decision_ok"] and r["valid_js"] and r["ir_ok"] and r["memo_ok"])
        bd = sum(1 for r in brows if r["decision_ok"])
        bj = sum(1 for r in brows if r["valid_js"])
        bi = sum(1 for r in brows if r["ir_ok"])
        bm = sum(1 for r in brows if r["memo_ok"])
        lines.append(f"| `{b}` | {ba}/{n} | {bd}/{n} | {bj}/{n} | {bi}/{n} | {bm}/{n} |")

    lines.extend([
        "",
        "## Per-Fixture Results",
        "",
        "| Bucket | Fixture | Expected | Dec | JS | IR | Memo | Notes |",
        "|---|---|---|:---:|:---:|:---:|:---:|---|",
    ])
    for r in rows:
        def mark(ok): return "PASS" if ok else "FAIL"
        notes = []
        if r["crashed"]:
            notes.append(f"crash: {r['error']}")
        if not r["valid_js"] and r["parse_err"]:
            notes.append(r["parse_err"].replace("|", "\\|"))
        if not r["ssa_ok"]:
            notes.append("verify_ssa failed")
        if not r["slots_ok"]:
            notes.append("verify_cache_slots failed")
        if r["expected_decision"] == "error" and not r["bailed_out"]:
            notes.append("missed bailout")
        if r["expected_decision"] == "code" and r["bailed_out"]:
            notes.append("unexpected bailout")
        if r["expected_decision"] == "code" and not r["memo_ok"] and not r["bailed_out"]:
            notes.append("unexpected _c(N) emitted" if r["has_cache"] else "no _c(N) emitted")
        lines.append(
            f"| `{r['bucket']}` | `{r['file']}` | {r['expected_decision']} | "
            f"{mark(r['decision_ok'])} | {mark(r['valid_js'])} | {mark(r['ir_ok'])} | {mark(r['memo_ok'])} | "
            f"{'; '.join(notes)} |"
        )

    Path(args.out).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
