// Use round divisions while leaving room for extreme markers.
export function valueAxis(values) {
  const min = Math.min(...values),
    max = Math.max(...values);
  const range = max - min || Math.abs(min) * 0.1 || 1;
  const unit = 10 ** Math.floor(Math.log10(range / 6)) || Number.MIN_VALUE;
  const step =
    ([1, 2, 2.5, 5, 10].find((k) => k * unit >= range / 6) || 10) * unit;
  const low = Math.floor((min - (min === max ? range / 2 : 0)) / step) * step;
  const high = Math.ceil((max + (min === max ? range / 2 : 0)) / step) * step;
  if (
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    low >= high ||
    low + step === low
  ) {
    const pad = Math.max(Math.abs(min) * 1e-6, 1e-12);
    return { low: min - pad, high: max + pad, ticks: [min] };
  }
  const ticks = Array.from(
    { length: Math.min(10, Math.round((high - low) / step) + 1) },
    (_, i) => Number((low + i * step).toPrecision(12)),
  );
  if (new Set(ticks).size < ticks.length)
    return { low, high, ticks: [min, max] };
  return { low, high, ticks };
}
export function timeAxis(first, last, width) {
  const span = last - first;
  const unit =
    span < 1000
      ? 1
      : span < 60000
        ? 1000
        : span < 3600000
          ? 60000
          : span < 86400000
            ? 3600000
            : 86400000;
  const spacing = span < 1000 ? 89 : span < 60000 ? 80 : 67;
  const goal = span / Math.max(2, Math.floor(width / spacing));
  const choices = [
    1, 2, 5, 10, 15, 20, 30, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000,
    15000, 30000, 60000, 120000, 300000, 600000, 900000, 1800000, 3600000,
    7200000, 10800000, 21600000, 43200000, 86400000,
  ];
  const step = choices.find((n) => n >= goal) || Math.ceil(goal / unit) * unit;
  const ticks = [];
  for (let t = Math.ceil(first / step) * step; t <= last; t += step) {
    const iso = new Date(t).toISOString();
    const label =
      step < 1000
        ? iso.slice(14, 23)
        : step < 60000
          ? iso.slice(11, 19)
          : step < 86400000
            ? iso.slice(11, 16)
            : span >= 31536000000
              ? iso.slice(0, 7)
              : iso.slice(5, 10);
    ticks.push({ t, label });
  }
  return ticks;
}
