// A deliberately narrow format keeps the browser and CLI import rules identical.
export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.shift()?.trim() !== "timestamp,value")
    throw Error("Use the header timestamp,value");
  if (lines.length < 3 || lines.length > 50000)
    throw Error("Provide 3 to 50,000 readings.");
  let previous = -Infinity;
  return lines.map((line, i) => {
    const [stamp, raw, ...extra] = line.split(",").map((x) => x.trim());
    const t = Date.parse(stamp),
      v = Number(raw);
    const fail = (reason) => {
      throw Error("Line " + (i + 2) + ": " + reason);
    };
    if (
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(stamp) ||
      !Number.isFinite(t) ||
      new Date(t).toISOString().slice(0, 19) !== stamp.slice(0, 19)
    )
      fail("expected a UTC timestamp like 2026-06-01T00:00:00Z");
    if (t <= previous) fail("timestamps must increase");
    if (
      extra.length ||
      !raw ||
      !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
      !Number.isFinite(v) ||
      Math.abs(v) > 1e12
    )
      fail("expected one numeric value within ±10¹²");
    previous = t;
    return { t, v };
  });
}

export const defaults = { interval: 60, delta: 5, run: 5 };
export function analyze(rows, config = {}) {
  const { interval, delta, run } = { ...defaults, ...config };
  if (
    !Number.isFinite(interval) ||
    interval < 0.001 ||
    !Number.isFinite(delta) ||
    delta <= 0 ||
    !Number.isInteger(run) ||
    run < 3
  )
    throw Error(
      "Use a positive change threshold, interval ≥ 0.001 seconds and a whole run length ≥ 3.",
    );
  const events = [];
  const step = interval * 1000;
  const gap = (i) => i > 0 && rows[i].t - rows[i - 1].t > 1.5 * step;
  let start = 0,
    missing = 0;
  const flush = (end) => {
    if (end - start + 1 >= run)
      events.push({
        type: "Flatline",
        from: start,
        to: end,
        detail: end - start + 1 + " identical readings at " + rows[start].v,
      });
  };
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1],
      cur = rows[i],
      next = rows[i + 1];
    if (gap(i) || prev.v !== cur.v) {
      flush(i - 1);
      start = i;
    }
    if (gap(i)) {
      const count = Math.round((cur.t - prev.t) / step) - 1;
      missing += count;
      events.push({
        type: "Gap",
        from: i - 1,
        to: i,
        detail: count + " estimated missing sample" + (count === 1 ? "" : "s"),
      });
    }
    // A sustained step is not an isolated spike. Require a return near baseline.
    if (
      next &&
      !gap(i) &&
      !gap(i + 1) &&
      Math.abs(prev.v - next.v) <= delta / 2 &&
      Math.abs(cur.v - prev.v) >= delta &&
      Math.abs(cur.v - next.v) >= delta
    )
      events.push({
        type: "Spike",
        from: i,
        to: i,
        detail: prev.v + " → " + cur.v + " → " + next.v,
      });
  }
  flush(rows.length - 1);
  return {
    settings: { interval, delta, run },
    samples: rows.length,
    missing,
    events: events
      .sort((a, b) => a.from - b.from)
      .map((e) => ({
        ...e,
        start: new Date(rows[e.from].t).toISOString(),
        end: new Date(rows[e.to].t).toISOString(),
      })),
  };
}
export function report(result) {
  const { interval, delta, run } = result.settings;
  return (
    [
      "# TraceTide · Sensor review",
      "",
      result.samples +
        " readings · " +
        result.missing +
        " estimated missing · " +
        result.events.length +
        " flags",
      "",
      "Interval " +
        interval +
        " s · Spike threshold " +
        delta +
        " · Flatline length " +
        run,
      "",
      "Flags are candidates for manual review. Times in UTC.",
      "",
      ...result.events.map(
        (e) =>
          "- " +
          e.type +
          " | " +
          e.start +
          (e.start === e.end ? "" : " to " + e.end) +
          " | " +
          e.detail,
      ),
    ].join("\n") + "\n"
  );
}
