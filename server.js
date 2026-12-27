import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const files = new Map([
  ["/", "index.html"],
  ["/app.js", "app.js"],
  ["/axes.js", "axes.js"],
  ["/studies.js", "studies.js"],
  ["/analyze.js", "analyze.js"],
  ["/style.css", "style.css"],
  ["/sample.csv", "sample.csv"],
]);
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  csv: "text/csv",
};
createServer(async (req, res) => {
  const name = files.get(req.url.split("?")[0]);
  if (!name) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(new URL(name, import.meta.url));
    res
      .writeHead(200, {
        "Content-Type": types[name.split(".").pop()] + "; charset=utf-8",
      })
      .end(data);
  } catch {
    res.writeHead(500).end();
  }
}).listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"));
