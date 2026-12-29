// Run after generation. Uses only the synthetic demo and Node built-ins.
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { demoReader } from "../src/lib/claims/history.ts";
import { bucket, field, header, parseFile } from "../src/lib/claims/synthetic.mjs";

const read = path => gunzipSync(readFileSync("public/experience/" + path + ".csv.gz")).toString();
const { months } = JSON.parse(readFileSync("src/lib/experience.json", "utf8"));
const expected = Array.from({ length: 256 }, () => []);
for (const { month } of months) {
  for (const line of read(month).trimEnd().split("\n").slice(1)) {
    const member = line.split(",")[1];
    expected[bucket(member)].push(line);
  }
}
let largest = 0;
for (const [key, rows] of expected.entries()) {
  const file = read("history/" + key);
  largest = Math.max(largest, Buffer.byteLength(file));
  const actual = parseFile(file);
  assert.equal(actual.length, rows.length);
  assert(actual.every((row, i) => row === rows[i]), "Index row mismatch");
}
assert.equal(bucket("M25000"), 25000 % 256);
assert.throws(() => bucket("M25001"));
const sample = expected[0][0];
const member = sample.split(",")[field.member];
const csv = header + "\n" + sample;
assert.throws(() => parseFile(csv.replace("id,member", "member,id")));
assert.throws(() => parseFile(csv + "\n" + sample));
assert.throws(() => parseFile(csv, "2001-01"));
const invalid = sample.split(",");
invalid[field.net] = "1.5";
assert.throws(() => parseFile(header + "\n" + invalid.join(",")));
let calls = 0;
globalThis.fetch = async url => {
  calls++;
  assert.equal(url, "/experience/history/0.csv");
  return new Response(read("history/0"));
};
const signal = new AbortController().signal;
const history = await demoReader.history(member, signal);
assert.deepEqual(history, expected[0].filter(row => row.split(",")[1] === member));
await assert.rejects(demoReader.history("../invalid", signal));
assert.equal(calls, 1);
console.log("Verified every partition and single-request lookup. Largest bytes:", largest);
