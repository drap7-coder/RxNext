// Compare browser-visible bytes against the synthetic build, including the legacy CSV URLs.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const root = "public/experience/";
const { months } = JSON.parse(readFileSync("src/lib/experience.json"));
const encoded = [
  ...months.map(m => m.month + ".csv"),
  ...Array.from({length:256}, (_,i) => "history/" + i + ".csv"),
];
const plain = ["2023.csv.gz","2024.csv.gz","members.csv","cb23.bin"];
const paths = [...encoded.map(path => path + ".gz"), ...plain];
const actual = readdirSync(root,{recursive:true}).filter(path => statSync(root+path).isFile());
assert.deepEqual(actual.sort(),paths.sort(),"Unexpected or missing generated assets. Move old raw CSVs outside public before building.");
const bytes = paths.reduce((sum,path) => sum + statSync(root+path).size,0);
console.log(paths.length,"generated assets,",bytes,"bytes");
assert(bytes <= 64000000,"Synthetic assets exceed the 64 MB budget");

if (process.argv.includes("--served")) {
  assert(process.env.BASE_URL, "Set BASE_URL to the server to verify");
  for (const path of [...encoded,...plain]) {
    const compressed = path.endsWith(".csv") && path !== "members.csv";
    const file = readFileSync(root+path+(compressed?".gz":""));
    const response = await fetch(new URL("/experience/"+path,process.env.BASE_URL),{redirect:"manual"});
    assert.equal(response.status,200,path);
    if (compressed) {
      assert.match(response.headers.get("content-type")??"",/^text\/csv/i,path);
    }
    const data = Buffer.from(await response.arrayBuffer());
    // Annual downloads remain gzip archives. Compressor versions can differ.
    const archive = path.endsWith(".gz");
    assert((archive ? gunzipSync(data) : data).equals(compressed || archive ? gunzipSync(file) : file),path);
  }
  console.log("All synthetic URLs matched the local build");
}
