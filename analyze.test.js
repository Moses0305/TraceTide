import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseCSV, analyze, report } from "./analyze.js";
const stream = (values) => values.map((v, i) => ({ t: i * 60000, v }));
const flags = (values, settings) =>
  analyze(stream(values), settings).events.map((e) => e.type);
test("demo has four flags and nine missing readings", () => {
  const r = analyze(parseCSV(readFileSync("sample.csv", "utf8")));
  assert.deepEqual(
    r.events.map((e) => e.type),
    ["Spike", "Gap", "Flatline", "Spike"],
  );
  assert.equal(r.missing, 9);
  assert.match(report(r), /9 estimated missing/);
});
test("threshold is inclusive in either direction", () =>
  assert.deepEqual(flags([10, 15, 10, 5, 10]), ["Spike", "Spike"]));
test("sustained steps are not spikes", () =>
  assert.deepEqual(flags([1, 1, 9, 9, 10]), []));
test("terminal plateau emitted once", () =>
  assert.deepEqual(flags([1, 2, 2, 2, 2], { run: 3 }), ["Flatline"]));
test("gap resets repeated readings", () => {
  const rows = stream([1, 1, 1, 1, 1]);
  rows[4].t += 60000;
  assert.deepEqual(
    analyze(rows).events.map((e) => e.type),
    ["Gap"],
  );
});
test("no spike across a gap", () => {
  const rows = stream([1, 10, 1]);
  rows[2].t *= 2;
  assert.equal(analyze(rows).events.length, 1);
});
test("invalid settings rejected", () => {
  for (const cfg of [{ interval: 0 }, { run: 3.1 }, { delta: -1 }])
    assert.throws(() => analyze(stream([1, 2, 3]), cfg));
});
const csv =
  "timestamp,value\r\n2026-01-01T00:00:00Z,0\r\n2026-01-01T00:01:00Z,-1.2\r\n2026-01-01T00:02:00Z,1e2";
test("CRLF and scientific notation", () =>
  assert.equal(parseCSV(csv)[2].v, 100));
test("bad timestamps and numbers fail closed", () => {
  for (const bad of ["", "NaN", "Infinity", "4,5", "<svg>"])
    assert.throws(() => parseCSV(csv.replace("1e2", bad)));
  assert.throws(() => parseCSV(csv.replace("02:00Z", "01:00Z")));
  assert.throws(() => parseCSV(csv.replace("01-01", "02-31")));
});
