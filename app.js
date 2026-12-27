import { analyze, parseCSV, report, defaults } from "./analyze.js";
const $ = (id) => document.getElementById(id);
const form = document.querySelector("form");
const colors = { Gap: "#b76a04", Spike: "#cf4552", Flatline: "#7660be" };
const clock = (t) => new Date(t).toISOString().slice(11, 19);
const stamp = (t) =>
  new Date(t).toISOString().replace("T", " ").replace(".000Z", "Z");
let rows,
  result,
  index = 0,
  page = 0,
  selected = -1,
  timer,
  x,
  y,
  source;
const seek = $("seek");
const chart = $("chart");
function stop() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "▶ Play";
}
function move(i) {
  index = i;
  seek.value = i;
  const row = rows[i];
  $("reading").textContent = stamp(row.t) + " · " + row.v;
  $("cursor").setAttribute("transform", "translate(" + x(row.t) + " 0)");
  $("dot").setAttribute("cy", y(row.v));
}
function draw() {
  if (!rows) return;
  const w = chart.clientWidth,
    h = chart.clientHeight,
    left = 53,
    right = w - 18,
    bottom = h - 29;
  const first = rows[0].t,
    last = rows.at(-1).t;
  const values = rows.map((r) => r.v);
  const min = Math.min(...values),
    max = Math.max(...values);
  x = (t) => left + ((t - first) / (last - first)) * (right - left);
  y = (v) =>
    max === min ? bottom / 2 : 14 + ((max - v) / (max - min)) * (bottom - 30);
  chart.setAttribute("viewBox", "0 0 " + w + " " + h);
  let html = "";
  for (let i = 0; i <= 4; i++) {
    const value = min + ((max - min) * i) / 4;
    if (max === min && i > 0) break;
    const py = y(value);
    html +=
      '<path stroke="#deebea" stroke-dasharray="4 4" d="M' +
      left +
      " " +
      py +
      "H" +
      right +
      '"/><text x="0" y="' +
      (py + 4) +
      '" fill="#526971">' +
      Number(value.toPrecision(3)) +
      "</text>";
  }
  const n = w < 450 ? 2 : 5;
  for (let i = 0; i <= n; i++) {
    const t = first + ((last - first) * i) / n;
    html +=
      '<text text-anchor="middle" x="' +
      x(t) +
      '" y="' +
      (h - 5) +
      '" fill="#526971">' +
      (last - first >= 86400000
        ? stamp(t).slice(5, 10)
        : last - first < 300000
          ? clock(t)
          : clock(t).slice(0, 5)) +
      "</text>";
  }
  const path = rows
    .map(
      ({ t, v }, i) =>
        (!i || t - rows[i - 1].t > 1500 * result.settings.interval
          ? "M"
          : "L") +
        x(t).toFixed(2) +
        " " +
        y(v).toFixed(2),
    )
    .join("");
  html +=
    '<path fill="none" stroke="#007e70" stroke-width="2.3" stroke-linejoin="round" d="' +
    path +
    '"/>';
  for (const event of result.events) {
    const a = rows[event.from],
      b = rows[event.to],
      color = colors[event.type];
    html +=
      event.type === "Spike"
        ? '<circle r="4" fill="' +
          color +
          '" cx="' +
          x(a.t) +
          '" cy="' +
          y(a.v) +
          '"/>'
        : '<rect x="' +
          x(a.t) +
          '" y="6" width="' +
          (x(b.t) - x(a.t)) +
          '" height="' +
          (bottom - 6) +
          '" fill="' +
          color +
          '" fill-opacity=".14" stroke="' +
          color +
          '" stroke-dasharray="3 4"/>';
  }
  // Only geometry derived from validated numbers and constant colors enters SVG.
  chart.innerHTML =
    html +
    '<g id="cursor"><path d="M0 4V' +
    bottom +
    '" stroke="#17363d"/><circle id="dot" r="5" fill="white" stroke="#17363d" stroke-width="2"/></g>';
  move(index);
}
function queue() {
  const list = $("events");
  list.replaceChildren();
  if (!result.events.length) list.textContent = "No flags under these rules.";
  result.events.slice(page * 4, page * 4 + 4).forEach((e, j) => {
    const button = document.createElement("button"),
      id = page * 4 + j;
    button.style.setProperty("--color", colors[e.type]);
    button.setAttribute("aria-pressed", id === selected);
    for (const [tag, text] of [
      ["b", e.type],
      ["time", stamp(rows[e.from].t)],
      ["span", e.detail],
    ]) {
      const item = document.createElement(tag);
      item.textContent = text;
      button.append(item);
    }
    button.onclick = () => {
      stop();
      selected = id;
      move(e.from);
      for (const b of list.children)
        b.setAttribute("aria-pressed", b === button);
    };
    list.append(button);
  });
  $("page").textContent =
    page + 1 + " / " + Math.ceil(result.events.length / 4);
  $("prev").disabled = page === 0;
  $("next").disabled = (page + 1) * 4 >= result.events.length;
  document.querySelector(".pager").hidden = result.events.length <= 4;
}
function load(data, name, settings) {
  const next = analyze(data, settings);
  stop();
  rows = data;
  result = next;
  source = name;
  page = 0;
  selected = -1;
  index = 0;
  $("source").textContent = name ? "LOCAL CSV" : "SYNTHETIC DEMO";
  $("title").textContent = name || "Water level · cm";
  $("count").textContent = rows.length;
  $("missing").textContent = result.missing;
  $("flags").textContent = result.events.length;
  seek.max = rows.length - 1;
  for (const [key, value] of Object.entries(result.settings))
    form.elements[key].value = value;
  $("error").textContent = "";
  draw();
  queue();
}
function settings() {
  return Object.fromEntries(
    Array.from(new FormData(form), ([key, value]) => [key, Number(value)]),
  );
}
async function demo() {
  try {
    const response = await fetch("sample.csv");
    if (!response.ok) throw Error("Cannot load example CSV.");
    load(parseCSV(await response.text()), "", defaults);
  } catch (e) {
    $("error").textContent = e.message;
  }
}
$("prev").onclick = () => {
  page--;
  queue();
};
$("next").onclick = () => {
  page++;
  queue();
};
$("upload").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error("Maximum file size is 5 MB.");
    load(parseCSV(await file.text()), file.name, settings());
  } catch (err) {
    $("error").textContent = err.message + " Previous data unchanged.";
  } finally {
    e.target.value = "";
  }
};
form.onsubmit = (e) => {
  e.preventDefault();
  if (rows)
    try {
      load(rows, source, settings());
    } catch (err) {
      $("error").textContent = err.message;
    }
};
$("reset").onclick = demo;
$("export").onclick = () => {
  if (!result) return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([report(result)], { type: "text/markdown" }),
  );
  link.download = "tracetide-report.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
seek.oninput = () => {
  stop();
  if (rows) move(Number(seek.value));
};
chart.onclick = (e) => {
  if (!rows) return;
  stop();
  const px = e.clientX - chart.getBoundingClientRect().left;
  let best = 0;
  for (let i = 1; i < rows.length; i++)
    if (Math.abs(x(rows[i].t) - px) < Math.abs(x(rows[best].t) - px)) best = i;
  move(best);
};
$("play").onclick = () => {
  if (!rows || timer) return stop();
  if (index === rows.length - 1) move(0);
  $("play").textContent = "Ⅱ Pause";
  timer = setInterval(() => {
    move(index + 1);
    if (index === rows.length - 1) stop();
  }, 100);
};
new ResizeObserver(draw).observe($("plot"));
demo();
