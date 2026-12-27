import { readFileSync } from "node:fs";
import { parseCSV, analyze, report, defaults } from "./analyze.js";
try {
  const [file, ...args] = process.argv.slice(2);
  if (!file)
    throw Error(
      "Usage: node cli.js file.csv [--interval=60] [--delta=5] [--run=5] [--json]",
    );
  const config = {};
  for (const arg of args) {
    if (arg === "--json") continue;
    const match = /^--(interval|delta|run)=(.+)$/.exec(arg);
    if (!match || !Object.hasOwn(defaults, match[1]))
      throw Error("Unknown option: " + arg);
    config[match[1]] = Number(match[2]);
  }
  const result = analyze(parseCSV(readFileSync(file, "utf8")), config);
  process.stdout.write(
    args.includes("--json")
      ? JSON.stringify(result, null, 2) + "\n"
      : report(result),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
