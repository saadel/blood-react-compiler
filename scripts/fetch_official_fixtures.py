#!/usr/bin/env python3
"""Fetch 100 official React Compiler fixtures from facebook/react.

Downloads real `.js`/`.ts`/`.jsx`/`.tsx` + `.expect.md` pairs from:
  compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler/

Filters out Flow-only syntax (`@flow`) and experimental `@enable*` pragmas,
and buckets them across:
  - ~30 core component & prop memoization cases
  - ~20 useMemo / useCallback / useState / useEffect hook cases
  - ~20 control flow & loop cases (if/else, ternaries, for, .map)
  - ~15 object/array/closure/JSX allocation & scope-merging cases
  - ~15 Rules-of-React bailout cases (error.* fixtures)

Usage:
  python3 scripts/fetch_official_fixtures.py [--out parity_fixtures] [--limit 100]
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

REPO = "facebook/react"
REF = "main"
BASE_PATH = "compiler/packages/babel-plugin-react-compiler/src/__tests__/fixtures/compiler"
RAW_BASE = f"https://raw.githubusercontent.com/{REPO}/{REF}/{BASE_PATH}"
TREE_API = f"https://api.github.com/repos/{REPO}/git/trees/{REF}?recursive=1"

BUCKET_TARGETS = {
    "core": 30,
    "hooks": 20,
    "control_flow": 20,
    "alloc_scope": 15,
    "bailout": 15,
}

VALID_EXTS = (".js", ".jsx", ".ts", ".tsx")
SKIP_PATTERNS = re.compile(
    r"(@flow|@enable|@disable|@compilationMode|@gating|@panicThreshold|"
    r"@outputMode|@validate|@customOptOutDirectives|@eslint|"
    r"exhaustive-deps|type\s+import\s+flow|opaque\s+type|declare\s+)",
    re.IGNORECASE,
)


def fetch_json(url: str):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "brc-parity-harness/0.2", "Accept": "application/vnd.github+json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "brc-parity-harness/0.2"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="replace")


def classify_candidate(name: str) -> str | None:
    low = name.lower()
    if low.startswith("error."):
        if any(k in low for k in ("conditional-hook", "hook-in-loop", "nested-hook", "hook-in-", "rules-of-hooks", "invalid-hook", "hook-call")):
            return "bailout"
        return "bailout"
    if any(k in low for k in ("usememo", "usecallback", "usestate", "useeffect", "use-memo", "use-callback", "use-state", "use-effect", "hook")):
        return "hooks"
    if any(k in low for k in ("for-loop", "for-of", "while-loop", "loop", "if-else", "ternary", "conditional", "map-", "-map", "switch", "logical")):
        return "control_flow"
    if any(k in low for k in ("object", "array", "closure", "jsx", "merge-scope", "reactive-scope", "allocation", "spread", "fragment")):
        return "alloc_scope"
    if any(k in low for k in ("simple", "basic", "prop", "destructure", "component", "memo", "reactive", "derived", "static", "constant", "early-return", "return")):
        return "core"
    return "core"


def is_clean_source(src: str) -> bool:
    if len(src) > 3500 or len(src) < 30:
        return False
    # Check header pragmas (first 6 lines)
    header = "\n".join(src.splitlines()[:8])
    if "@flow" in header or "@enable" in header or "@compilationMode" in header:
        return False
    if "@gating" in header or "@panicThreshold" in header or "@outputMode" in header:
        return False
    if "@eslint" in header or "@customOptOutDirectives" in header or "@validate" in header:
        return False
    if "class " in src or "function*" in src or "yield " in src:
        return False
    return True


def is_clean_expect(expect_md: str) -> str | None:
    """Return 'error' or 'code' if expect.md is a clean standard fixture, else None."""
    if "## Error" in expect_md:
        return "error"
    if "## Code" in expect_md:
        return "code"
    return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="parity_fixtures")
    ap.add_argument("--manifest", default="scripts/parity_manifest.json")
    ap.add_argument("--scale", type=int, default=1, help="Multiply each bucket target by this factor (default 1 = 100 fixtures)")
    args = ap.parse_args()

    targets = {k: v * max(args.scale, 1) for k, v in BUCKET_TARGETS.items()}

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = Path(args.manifest)

    # Check if manifest already exists and just download those exact files
    print(f"Fetching fixture list from {REPO}/{BASE_PATH} ...")
    try:
        tree = fetch_json(TREE_API)
    except Exception as e:
        print(f"ERROR fetching GitHub tree: {e}", file=sys.stderr)
        return 1

    prefix = BASE_PATH + "/"
    all_files = set()
    for item in tree.get("tree", []):
        p = item.get("path", "")
        if item.get("type") == "blob" and p.startswith(prefix):
            rel = p[len(prefix):]
            if "/" not in rel:  # top-level fixtures only
                all_files.add(rel)

    # Find pairs (src_file, expect_file)
    candidates_by_bucket: dict[str, list[tuple[str, str]]] = {k: [] for k in BUCKET_TARGETS}
    for rel in sorted(all_files):
        stem, ext = os.path.splitext(rel)
        if ext not in VALID_EXTS:
            continue
        if rel.endswith(".expect.md"):
            continue
        exp = stem + ".expect.md"
        if exp not in all_files:
            continue
        # Skip overly obscure / experimental filenames upfront
        low = stem.lower()
        if any(s in low for s in ("flow", "enable", "todo", "fbt", "graphql", "eslint", "panic", "reanimated", "fire", "debug", "lower-context", "gating", "infer-effect", "exhaustive", "preserve-memo")):
            continue
        bucket = classify_candidate(stem)
        if bucket is None:
            continue
        candidates_by_bucket[bucket].append((rel, exp))

    # Prefer shorter, cleaner, classic fixture names per bucket
    def score_name(pair: tuple[str, str], bucket: str) -> tuple[int, str]:
        name = pair[0].lower()
        bonus = 0
        if bucket == "bailout" and any(k in name for k in ("conditional-hook", "hook-in-loop", "rules-of-hooks", "nested-hook", "hook-in-if", "hook-in-ternary", "invalid-hook")):
            bonus -= 40
        if bucket == "hooks" and any(k in name for k in ("usememo", "usecallback", "usestate", "useeffect", "use-memo", "use-callback", "use-state", "use-effect")):
            bonus -= 30
        if bucket == "control_flow" and any(k in name for k in ("for-loop", "for-of", "while-loop", "ternary", "if-else", "map")):
            bonus -= 20
        if bucket == "alloc_scope" and any(k in name for k in ("merge", "object-literal", "array-literal", "jsx", "closure", "spread", "fragment")):
            bonus -= 20
        if name.endswith(".js") or name.endswith(".jsx"):
            bonus -= 5
        return (bonus + len(name), name)

    for b in candidates_by_bucket:
        candidates_by_bucket[b].sort(key=lambda pair: score_name(pair, b))
        print(f"  bucket {b:12s}: {len(candidates_by_bucket[b])} candidate pairs")

    selected: list[dict] = []

    def try_download(pair: tuple[str, str], bucket: str):
        src_rel, exp_rel = pair
        try:
            src = fetch_text(f"{RAW_BASE}/{src_rel}")
            if not is_clean_source(src):
                return None
            exp = fetch_text(f"{RAW_BASE}/{exp_rel}")
            decision = is_clean_expect(exp)
            if decision is None:
                return None
            if bucket == "bailout" and decision != "error":
                return None
            if bucket != "bailout" and decision != "code":
                return None
            return {
                "file": src_rel,
                "expect": exp_rel,
                "bucket": bucket,
                "expected_decision": decision,
                "src": src,
                "exp": exp,
            }
        except Exception:
            return None

    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        for bucket, target in targets.items():
            got = []
            cands = candidates_by_bucket[bucket]
            idx = 0
            while len(got) < target and idx < len(cands):
                need = target - len(got)
                batch = cands[idx: idx + max(need * 2, 16)]
                idx += len(batch)
                futs = [pool.submit(try_download, pair, bucket) for pair in batch]
                for fut in concurrent.futures.as_completed(futs):
                    res = fut.result()
                    if res is not None and len(got) < target:
                        got.append(res)
            got.sort(key=lambda r: r["file"])
            print(f"  fetched {bucket:12s}: {len(got)}/{target}")
            for item in got:
                (out_dir / item["file"]).write_text(item["src"], encoding="utf-8")
                (out_dir / item["expect"]).write_text(item["exp"], encoding="utf-8")
                selected.append({
                    "file": item["file"],
                    "expect": item["expect"],
                    "bucket": item["bucket"],
                    "expected_decision": item["expected_decision"],
                })

    selected.sort(key=lambda r: (r["bucket"], r["file"]))
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(selected, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {len(selected)} fixtures to {out_dir}/ and manifest to {manifest_path}")
    return 0 if len(selected) == sum(targets.values()) else 1


if __name__ == "__main__":
    raise SystemExit(main())
