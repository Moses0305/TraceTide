import { timeAxis, valueAxis } from "./axes.js";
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
function isWater() {
  return !source && $("title").textContent === "Water level · cm";
}
function valueLabel(v) {
  return v + (isWater() ? " cm" : "");
}
function move(i) {
  index = i;
  seek.value = i;
  const row = rows[i];
  const text = stamp(row.t) + " · " + valueLabel(row.v);
  $("reading").textContent = text;
  seek.setAttribute("aria-valuetext", text);
  $("cursor").setAttribute("transform", "translate(" + x(row.t) + " 0)");
  $("dot").setAttribute("cy", y(row.v));
  $("tip").hidden = true;
  if (selected !== -1 && result.events[selected].from !== i) {
    selected = -1;
    guide();
    $("events")
      .querySelector("[aria-pressed=true]")
      ?.setAttribute("aria-pressed", "false");
  }
}
function draw() {
  if (!rows) return;
  const w = chart.clientWidth,
    h = chart.clientHeight,
    top = 20,
    bottom = h - 36;
  const first = rows[0].t,
    last = rows.at(-1).t;
  const { ticks, low, high } = valueAxis(rows.map((r) => r.v));
  const left = Math.max(31, ...ticks.map((v) => String(v).length * 7 + 10)),
    right = w - 14;
  x = (t) => left + ((t - first) / (last - first)) * (right - left);
  y = (v) => bottom - ((v - low) / (high - low)) * (bottom - top);
  chart.setAttribute("viewBox", "0 0 " + w + " " + h);
  let html =
    '<defs><linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#314ef1" stop-opacity=".24"/><stop offset="1" stop-color="#5e78fb" stop-opacity=".025"/></linearGradient><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7L7 0" stroke="#db8a1c" opacity=".45"/></pattern></defs>';
  for (const value of ticks) {
    const py = y(value);
    html +=
      '<path stroke="#e5e4db" d="M' +
      left +
      " " +
      py +
      "H" +
      right +
      '"/><text text-anchor="end" x="' +
      (left - 9) +
      '" y="' +
      (py + 4) +
      '">' +
      value +
      "</text>";
  }
  for (const { t, label } of timeAxis(first, last, right - left)) {
    const px = x(t);
    html +=
      '<text text-anchor="' +
      (px - left < 22 ? "start" : right - px < 22 ? "end" : "middle") +
      '" x="' +
      px +
      '" y="' +
      (h - 10) +
      '">' +
      label +
      "</text>";
  }
  // Start a new filled path after every gap, including single-point segments.
  let start = 0;
  const line = [],
    area = [],
    isolated = [];
  for (let i = 0; i < rows.length; i++) {
    const { v, t } = rows[i],
      px = x(t).toFixed(2),
      py = y(v).toFixed(2);
    const point = (start === i ? "M" : "L") + px + " " + py;
    line.push(point);
    area.push(point);
    if (!rows[i + 1] || rows[i + 1].t - t > 1500 * result.settings.interval) {
      area.push(" V" + bottom + " H" + x(rows[start].t) + "Z");
      if (start === i)
        isolated.push(
          '<circle fill="#203ecb" r="3" cx="' + px + '" cy="' + py + '"/>',
        );
      start = i + 1;
    }
  }
  html +=
    '<path fill="url(#sea)" d="' +
    area.join("") +
    '"/><path fill="none" stroke="#203ecb" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" d="' +
    line.join("") +
    '"/>' +
    isolated.join("");
  for (const e of result.events) {
    const a = rows[e.from],
      b = rows[e.to],
      px = x(a.t),
      py = y(a.v),
      color = colors[e.type];
    if (e.type === "Gap")
      html +=
        '<rect x="' +
        px +
        '" y="' +
        top +
        '" width="' +
        (x(b.t) - px) +
        '" height="' +
        (bottom - top) +
        '" fill="url(#hatch)"/>';
    else if (e.type === "Flatline")
      html +=
        '<path d="M' +
        px +
        " " +
        py +
        "H" +
        x(b.t) +
        '" stroke="' +
        color +
        '" stroke-width="5" stroke-linecap="round"/>';
    else
      html +=
        '<circle r="6" fill="' +
        color +
        '" stroke="white" stroke-width="2" cx="' +
        px +
        '" cy="' +
        py +
        '"/>';
  }
  chart.innerHTML =
    html +
    '<g id="cursor"><path d="M0 ' +
    top +
    "V" +
    bottom +
    '" stroke="#213acb" stroke-dasharray="3 4"/><circle id="dot" r="5" fill="white" stroke="#203ecb" stroke-width="2.5"/></g>';
  chart.setAttribute(
    "aria-label",
    $("title").textContent +
      " from " +
      stamp(first) +
      " to " +
      stamp(last) +
      ". " +
      result.events.length +
      " flags. Use the reading slider to explore samples.",
  );
  move(index);
}
function nearest(px) {
  let lo = 0,
    hi = rows.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (x(rows[mid].t) < px) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && px - x(rows[lo - 1].t) < x(rows[lo].t) - px ? lo - 1 : lo;
}
function preview(px) {
  const i = nearest(px),
    row = rows[i],
    tip = $("tip");
  const j = px < x(row.t) ? i - 1 : i;
  const inGap =
    rows[j] &&
    rows[j + 1] &&
    rows[j + 1].t - rows[j].t > 1500 * result.settings.interval &&
    Math.abs(x(row.t) - px) > 3;
  tip.textContent = inGap
    ? "No readings in this gap"
    : (isWater() ? clock(row.t) : stamp(row.t)) +
      (isWater() ? " UTC · " : " · ") +
      valueLabel(row.v);
  tip.hidden = false;
  tip.style.left =
    Math.max(
      0,
      Math.min(px - tip.offsetWidth / 2, chart.clientWidth - tip.offsetWidth),
    ) + "px";
  tip.style.top =
    (inGap || y(row.v) > chart.clientHeight * 0.4
      ? 7
      : chart.clientHeight - tip.offsetHeight - 40) + "px";
}
chart.onpointermove = (e) => {
  if (rows && !timer && e.pointerType === "mouse")
    preview(e.clientX - chart.getBoundingClientRect().left);
};
chart.onpointerleave = () => {
  $("tip").hidden = true;
};
function explain(e) {
  const a = rows[e.from],
    b = rows[e.to];
  if (e.type === "Gap")
    return (
      "No readings between " +
      clock(a.t) +
      " and " +
      clock(b.t) +
      " UTC. At " +
      result.settings.interval +
      " s per reading, that leaves " +
      e.detail +
      "."
    );
  if (e.type === "Flatline")
    return (
      e.to -
      e.from +
      1 +
      " readings stayed at " +
      valueLabel(a.v) +
      ". Check whether the sensor rounds values or stopped updating."
    );
  const v = rows[e.from - 1].v;
  return (
    "The reading " +
    (a.v > v ? "rose" : "fell") +
    " from " +
    valueLabel(v) +
    " to " +
    valueLabel(a.v) +
    ", then returned to " +
    valueLabel(rows[e.to + 1].v) +
    "."
  );
}
const lessons = [
  [
    "A sudden rise",
    "At 06:37 the level jumps to 89 cm for one minute. Check nearby instruments before treating this isolated point as a real surge.",
  ],
  [
    "Nine missing readings",
    "The last reading before the break is at 07:16. The next is at 07:26. Nine one-minute samples are missing, so the graph leaves that time blank.",
  ],
  [
    "A level that holds still",
    "From 07:49 through 08:04, all 16 readings are 58.2 cm. Still water, rounded values and a stuck sensor can look identical.",
  ],
  [
    "A sudden drop",
    "At 08:32 the level dips to 38 cm and rebounds. The spike rule catches drops too. Try setting the threshold to 50 cm to leave only the gap and flatline.",
  ],
];
function guide() {
  const active =
    isWater() &&
    Object.keys(defaults).every((k) => defaults[k] === result.settings[k]) &&
    result.events.length === 4;
  $("tour").hidden = !active;
  if (!active) return;
  $("lesson").textContent =
    selected < 0
      ? "Explore four events"
      : selected + 1 + " / 4 · " + lessons[selected][0];
  $("reason").textContent =
    selected < 0
      ? "Follow the timeline to see what each flag means and what you might check next."
      : lessons[selected][1];
  $("prior").hidden = selected < 0;
  $("prior").disabled = selected === 0;
  $("advance").textContent =
    selected < 0 ? "Start tour →" : selected === 3 ? "Finish" : "Next →";
}
function jump(id) {
  stop();
  if (id === 4) {
    selected = -1;
    move(0);
    queue();
    guide();
    return;
  }
  $("events").children[id].click();
}
$("advance").onclick = () => jump(selected + 1);
$("prior").onclick = () => jump(selected - 1);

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
      [
        "time",
        isWater()
          ? clock(rows[e.from].t).slice(0, 5) + " UTC"
          : stamp(rows[e.from].t),
      ],
      ["span", explain(e)],
    ]) {
      const item = document.createElement(tag);
      item.textContent = text;
      button.append(item);
    }
    button.onclick = () => {
      stop();
      selected = id;
      guide();
      move(e.from);
      preview(x(rows[e.from].t));
      if (
        window.innerWidth <= 960 ||
        $("plot").getBoundingClientRect().bottom > window.innerHeight
      )
        $("plot").scrollIntoView({ block: "center" });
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
  $("context").textContent = isWater()
    ? "This simulated gauge measures water level every minute from 06:00 to 09:00 UTC on 14 June 2026. Look for a sudden rise, a drop, a gap in the log and a stretch of identical readings."
    : name
      ? "Your file is open locally. Set the interval below to match how often your sensor records a value."
      : "Synthetic field study. Each point is a simulated reading. Adjust the rules below to see which patterns are flagged.";
  $("legendName").textContent = isWater() ? "Water level (cm)" : "Reading";
  $("reset").textContent = isWater() ? "Reset demo" : "Load demo";
  $("rangeInfo").textContent = isWater()
    ? "14 Jun 2026 · UTC"
    : stamp(rows[0].t) + " – " + stamp(rows.at(-1).t);
  $("eventHelp").textContent = result.events.length
    ? "Select an event to jump to its reading. Each flag is a clue to investigate."
    : "Try a lower threshold or a shorter flatline length.";
  guide();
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
  move(nearest(px));
  preview(px);
};
$("play").onclick = () => {
  if (!rows || timer) return stop();
  if (index === rows.length - 1) move(0);
  $("play").textContent = "Ⅱ Pause";
  timer = setInterval(
    () => {
      move(index + 1);
      if (index === rows.length - 1) stop();
    },
    Number($("speed").value),
  );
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

$("speed").onchange = () => {
  if (timer) {
    stop();
    $("play").click();
  }
};
