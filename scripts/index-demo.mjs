// Only run after generation. Keep the independent reconciliation audit separate.
import { gzipSync, gunzipSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { bucket, field, header, parseFile } from "../src/lib/claims/synthetic.mjs";

const root = "public/experience";
const { months } = JSON.parse(readFileSync("src/lib/experience.json", "utf8"));
const parts = new Map();
for (const { month, events } of months) {
  const rows = parseFile(gunzipSync(readFileSync(root + "/" + month + ".csv.gz")).toString(), month);
  if (rows.length !== events) throw Error("Unexpected event count for " + month);
  for (const row of rows) {
    const key = bucket(row.split(",")[field.member]);
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(row);
  }
}
mkdirSync(root + "/history", { recursive: true });
for (const [key, rows] of parts)
  writeFileSync(root + "/history/" + key + ".csv.gz", gzipSync([header, ...rows].join("\n") + "\n", {level:8}));
console.log("Generated", parts.size, "synthetic history partitions");
