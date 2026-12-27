// Each study is a small reproducible experiment with the same analyzer as the dashboard.
export const studies = [
  {
    id: "spike",
    title: "One high point",
    paper: "#203ecb",
    ink: "#fff9df",
    sun: "#ff7543",
    question:
      "A reading jumps for one minute and immediately returns. How far does it need to move to count as a spike?",
    detail:
      "The peak sits 12 units above both neighbors. A threshold of 15 ignores it. Look for interference or a real short-lived event before discarding a measurement.",
    change: { delta: 15 },
    rule: "Threshold 15",
  },
  {
    id: "gap",
    title: "Lost minutes",
    paper: "#ffc3d2",
    ink: "#4b193f",
    sun: "#ff6435",
    question:
      "What can an empty stretch of a trace tell us about a connection?",
    detail:
      "Four missing minutes separate the readings. With a five-minute interval, the same break looks routine. Check the configured sampling rate before reporting an outage.",
    change: { interval: 300 },
    rule: "Interval 300 s",
  },
  {
    id: "flatline",
    title: "Still water",
    paper: "#d5e88a",
    ink: "#123e2d",
    sun: "#ff8846",
    question: "Could a perfectly level signal come from a working device?",
    detail:
      "Eight identical readings trip the default five-sample rule. A longer minimum run filters out shorter plateaus. Rounding can also make slowly changing readings look constant.",
    change: { run: 10 },
    rule: "Run length 10",
  },
  {
    id: "step",
    title: "A new level",
    paper: "#ff6537",
    ink: "#241d1a",
    sun: "#fff5d9",
    question: "Why does a sudden step escape the spike detector?",
    detail:
      "A spike must return close to the previous value. A step changes the baseline and stays there, so even a lower threshold leaves it unflagged. Compare against a reference sensor.",
    change: { delta: 2 },
    rule: "Threshold 2",
  },
  {
    id: "dip",
    title: "Brief dip",
    paper: "#c5b4ff",
    ink: "#2e175f",
    sun: "#fbfb7c",
    question: "Do downward changes count too?",
    detail:
      "The same rule works in both directions. This reading falls four units below its neighbors, just under the default threshold. A threshold of three reveals the dip.",
    change: { delta: 3 },
    rule: "Threshold 3",
  },
];
export function studyData(id) {
  return Array.from({ length: 25 }, (_, i) => {
    let v = 30 + Math.round(20 * Math.sin(i / 3)) / 10;
    if (id === "flatline" && i >= 8 && i <= 15) v = 32;
    if (id === "step" && i >= 12) v += 10;
    if ((id === "dip" || id === "spike") && Math.abs(i - 12) <= 1)
      v = i === 12 ? (id === "dip" ? 26 : 42) : 30;
    return { t: Date.UTC(2026, 5, 14, 6, i), v };
  }).filter((_, i) => id !== "gap" || i < 10 || i > 13);
}
