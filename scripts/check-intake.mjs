import assert from "node:assert/strict";
import { intake } from "../src/lib/claims/intake.mjs";
const db = new Map();
const store = { getItem: key => db.get(key) ?? null, setItem: (k, v) => db.set(k, v) };
const read = (actor = "analyst", tenant = "summit") => intake(store, actor, tenant);
assert.throws(() => read("observer", "acme"));
assert.throws(() => read("unknown"));
assert.throws(() => read("observer").submit("validate", "clean"));
assert.throws(() => read("reviewer").submit("approve", "clean"));
assert.throws(() => read().submit("validate", "unknown"));
const stale = read();
for (const sample of ["duplicate", "mismatch", "ineligible"]) {
  read().submit("validate", sample);
  assert.equal(read().history.at(-1).status, "Blocked");
  assert.throws(() => read("reviewer").submit("approve", sample));
}
assert.throws(() => stale.submit("validate", "clean"));
read().submit("validate", "clean");
assert.equal(read("observer").pending, "clean");
assert.equal(read("analyst", "acme").history.length, 0);
assert.throws(() => read().submit("approve", "clean"));
read("reviewer").submit("approve", "clean");
assert.equal(read().history.at(-1).net, 10650);
assert.throws(() => read().submit("validate", "clean"));
db.set("rxnext:intake:v1:acme", db.get("rxnext:intake:v1:summit"));
assert.throws(() => read("analyst", "acme"));
console.log("Intake checks passed");
