// Fixed, adjacent seeds. Replications skip all writes and exercise the same generator.
import { population } from "../src/lib/claims/synthetic.mjs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const results = [];
for (let seed = 437291; seed <= 437300; seed++) {
  const [a, b] = JSON.parse(
    execFileSync(
      process.execPath,
      ["scripts/employer.mjs", "--replicate", String(seed)],
      { encoding: "utf8" },
    ),
  );
  for (const y of [a, b]) {
    assert.equal(
      y.net,
      y.ingredient + y.fee - y.memberPaid + y.admin - y.received,
    );
    assert.equal(y.fills, y.events - y.rejects - 2 * y.reversals);
    assert.equal(
      y.net,
      y.specialty + y.biosimilar + y.other + y.glp1 + y.rebate,
    );
    assert.equal(y.lives, 12 * population.monthly);
  }
  const net = (y) => (y.plan + y.memberPaid - y.received) / y.lives;
  results.push({
    seed,
    fills: (b.fills * 12) / b.lives,
    pmpm: b.net / b.lives / 100,
    trend: net(b) / net(a) - 1,
    top1: b.top1 / b.net,
    specialty: b.channels.Specialty.net / b.net,
    gdr: b.generic / b.traditional,
    rebates: b.received / (b.ingredient + b.fee),
  });
}
const output = JSON.stringify(results, null, 2) + "\n";
if (process.argv.includes("--check"))
  assert.equal(
    output === readFileSync("src/lib/replicates.json", "utf8"),
    true,
  );
else writeFileSync("src/lib/replicates.json", output);
console.table(
  results.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, +v.toFixed(4)])),
  ),
);
