import assert from "node:assert/strict";
import brc from "./index.js";

const source = `export function Card({ title, count = 0 }) {
  const header = <h2 className="card-title">{title}</h2>;
  return (
    <section>
      {header}
      <span>{count}</span>
    </section>
  );
}
`;

const plugin = brc();
plugin.buildStart();
const result = plugin.transform(source, "/tmp/example/src/Card.tsx");

assert.ok(result, "transform should return code + map");
assert.equal(typeof result.code, "string");
assert.ok(result.code.includes("react/compiler-runtime"), "compiled output imports compiler runtime");
assert.ok(result.code.includes("_c("), "compiled output allocates a memo cache");

const map = result.map;
assert.equal(map.version, 3, "Source Map v3 version field");
assert.deepEqual(map.sources, ["/tmp/example/src/Card.tsx"]);
assert.deepEqual(map.sourcesContent, [source]);
assert.ok(typeof map.mappings === "string" && map.mappings.length > 0, "mappings must be non-empty");
assert.match(map.mappings, /^[A-Za-z0-9+/;,]+$/, "mappings use Base64 VLQ characters only");

// Decode the first segment of every line to ensure original line indexes stay in range.
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function decodeVlq(segment) {
  const vals = [];
  let i = 0;
  while (i < segment.length) {
    let result = 0;
    let shift = 0;
    let digit;
    do {
      digit = B64.indexOf(segment[i++]);
      assert.ok(digit >= 0, "valid Base64 VLQ digit");
      result |= (digit & 31) << shift;
      shift += 5;
    } while (digit & 32);
    vals.push(result & 1 ? -(result >>> 1) : result >>> 1);
  }
  return vals;
}
let prevSource = 0;
let prevOrigLine = 0;
let prevOrigCol = 0;
const originalLineCount = source.split("\n").length;
for (const line of map.mappings.split(";")) {
  if (!line) continue;
  const seg = line.split(",")[0];
  const vals = decodeVlq(seg);
  assert.equal(vals.length, 4, "segment has 4 fields");
  prevSource += vals[1];
  prevOrigLine += vals[2];
  prevOrigCol += vals[3];
  assert.equal(prevSource, 0);
  assert.ok(prevOrigLine >= 0 && prevOrigLine < originalLineCount, "original line in range");
  assert.ok(prevOrigCol >= 0);
}

// Passthrough files produce no transform/map.
assert.equal(plugin.transform("export const x = 1;\n", "/tmp/example/src/plain.js"), null);

console.log("vite-plugin-brc source map smoke test: PASS (" + map.mappings.split(";").length + " mapped lines)");
