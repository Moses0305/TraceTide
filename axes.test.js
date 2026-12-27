import test from "node:test";
import assert from "node:assert/strict";
import { valueAxis, timeAxis } from "./axes.js";
test("water demo uses ten-centimeter steps", () =>
  assert.deepEqual(valueAxis([38, 89]).ticks, [30, 40, 50, 60, 70, 80, 90]));
test("constant, fractional and negative series keep finite scales", () => {
  for (const values of [
    [0, 0],
    [-11, -11],
    [0.001, 0.003],
    [-1, 6],
    [1e12, 1e12 - 0.01],
  ]) {
    const { ticks, low, high } = valueAxis(values);
    assert.ok(Number.isFinite(high - low) && high > low);
    assert.ok(low <= Math.min(...values) && high >= Math.max(...values));
    assert.equal(ticks.length, new Set(ticks).size);
  }
});
test("time ticks adapt to available width", () => {
  const hour = 3600000;
  assert.deepEqual(
    timeAxis(0, hour * 3, 260).map((t) => t.label),
    ["00:00", "01:00", "02:00", "03:00"],
  );
  assert.equal(timeAxis(0, hour * 3, 760).length, 7);
});
test("timestamps within a second stay distinct", () => {
  const ticks = timeAxis(100, 550, 300);
  assert.equal(new Set(ticks.map((t) => t.label)).size, ticks.length);
});
