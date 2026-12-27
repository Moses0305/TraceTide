import { studies, studyData } from "./studies.js";
import { analyze, parseCSV, report, defaults } from "./analyze.js";
const $ = (id) => document.getElementById(id);
const form = $("rules");
const colors = { Gap: "#b76a04", Spike: "#e34422", Flatline: "#7143ca" };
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
      '<path stroke="#d8d6c9" stroke-dasharray="4 4" d="M' +
      left +
      " " +
      py +
      "H" +
      right +
      '"/><text x="0" y="' +
      (py + 4) +
      '" fill="#555552">' +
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
      '" fill="#555552">' +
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
    '<path fill="none" stroke="#203ecb" stroke-width="2.3" stroke-linejoin="round" d="' +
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
function load(data, name, settings, exampleTitle) {
  const next = analyze(data, settings);
  stop();
  rows = data;
  result = next;
  source = name;
  page = 0;
  selected = -1;
  index = 0;
  $("source").textContent = name ? "LOCAL CSV" : "SYNTHETIC DEMO";
  $("title").textContent = name || exampleTitle || "Water level · cm";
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
let revision = 0;
async function demo() {
  const request = ++revision;
  try {
    const response = await fetch("sample.csv");
    if (!response.ok) throw Error("Cannot load example CSV.");
    const text = await response.text();
    if (request === revision) load(parseCSV(text), "", defaults);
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
  const request = ++revision;
  try {
    if (file.size > 5000000) throw Error("Maximum file size is 5 MB.");
    const text = await file.text();
    if (request === revision) load(parseCSV(text), file.name, settings());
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
      load(rows, source, settings(), $("title").textContent);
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

function illustration(id, cover) {
  const data = studyData(id),
    min = Math.min(...data.map((r) => r.v)),
    max = Math.max(...data.map((r) => r.v));
  const line = data
    .map(
      (r, i) =>
        (!i || r.t - data[i - 1].t > 60000 ? "M" : "L") +
        (((r.t - data[0].t) / 60000) * 15 + 10) +
        " " +
        (100 - ((r.v - min) / (max - min)) * 80),
    )
    .join("");
  return (
    '<svg viewBox="0 0 380 140" aria-hidden="true"><circle cx="262" cy="62" r="51" fill="var(--sun)"/>' +
    Array.from(
      { length: cover ? 7 : 1 },
      (_, i) =>
        '<path transform="translate(0 ' +
        i * 6 +
        ')" stroke="currentColor" stroke-width="3" fill="none" stroke-linejoin="round" d="' +
        line +
        '"/>',
    ).join("") +
    "</svg>"
  );
}
function paint(node, s) {
  node.style.setProperty("--paper", s.paper);
  node.style.setProperty("--ink", s.ink);
  node.style.setProperty("--sun", s.sun);
}
const strip = $("strip"),
  study = $("study");
studies.forEach((s, i) => {
  const a = document.createElement("a");
  a.href = "#case-" + s.id;
  paint(a, s);
  a.innerHTML =
    "<span>TraceTide / 0" +
    (i + 1) +
    " ↗</span>" +
    illustration(s.id, true) +
    "<b>" +
    s.title +
    "</b>";
  strip.append(a);
});
function slide(dir) {
  const max = strip.scrollWidth - strip.clientWidth;
  const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
  strip.scrollLeft =
    dir === 1 && strip.scrollLeft >= max - 1
      ? 0
      : dir === -1 && strip.scrollLeft < 1
        ? max
        : strip.scrollLeft + dir * step;
}
$("back").onclick = () => slide(-1);
$("forward").onclick = () => slide(1);
function openCase() {
  const i = studies.findIndex((s) => location.hash === "#case-" + s.id);
  if (i < 0) {
    study.close();
    return;
  }
  stop();
  const s = studies[i],
    data = studyData(s.id);
  $("edition").textContent = "Field guide / 0" + (i + 1) + " · Synthetic data";
  $("studyTitle").textContent = s.title;
  $("question").textContent = s.question;
  $("explain").textContent = s.detail;
  paint($("example"), s);
  $("example").innerHTML = illustration(s.id, false);
  let changed = false;
  function update() {
    const r = analyze(data, changed ? s.change : defaults);
    $("finding").textContent =
      (changed ? s.rule : "Default rules") +
      " · " +
      r.events.length +
      (r.events.length === 1 ? " flag · " : " flags · ") +
      r.missing +
      " estimated missing";
    $("compare").textContent = changed
      ? "Restore defaults"
      : "Try " + s.rule.toLowerCase();
  }
  update();
  $("compare").onclick = () => {
    changed = !changed;
    update();
  };
  $("inspect").onclick = () => {
    revision++;
    load(data, "", changed ? s.change : defaults, s.title);
    study.close();
    location.hash = "inspector";
  };
  if (!study.open) study.showModal();
}
$("close").onclick = () => study.close();
study.onclose = () => {
  if (location.hash.startsWith("#case-"))
    history.replaceState(null, "", "#guide");
};
$("print").onclick = () => window.print();
window.addEventListener("hashchange", openCase);
openCase();
$("contact").onsubmit = (e) => {
  e.preventDefault();
  const fields = new FormData(e.currentTarget);
  const body = fields.get("body") + "\n\n" + fields.get("sender");
  location.href =
    "mailto:saliviomosesandrew8@gmail.com?subject=TraceTide%20feedback&body=" +
    encodeURIComponent(body);
};
