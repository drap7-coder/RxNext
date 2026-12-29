// Independent readback from the downloadable files. All money stays in cents.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
const { years, months } = JSON.parse(readFileSync("src/lib/experience.json"));
const csv = (file) =>
  readFileSync("public/experience/" + file, "utf8")
    .trimEnd()
    .split("\n");
const eligibility = new Map();
for (const line of csv("members.csv").slice(1)) {
  const [member, , , , , start, end] = line.split(",");
  assert(start <= end && !eligibility.has(member));
  eligibility.set(member, [start, end]);
}
assert.equal(eligibility.size, 50000);
const ids = new Uint8Array(1 + years[0].events + years[1].events);
const fields = [
  "ingredient",
  "fee",
  "memberPaid",
  "plan",
  "earned",
  "received",
  "admin",
  "net",
];
for (const [i, y] of years.entries()) {
  const year = String(2023 + i);
  const file = gunzipSync(
    readFileSync("public/experience/" + year + ".csv.gz"),
  ).toString();
  let offset = 0;
  const users = new Set(),
    glp = new Set(),
    costs = new Map(),
    drugs = {},
    groups = {},
    channels = {},
    lipid = new Map();
  const period = months.filter((m) => m.month.startsWith(year));
  assert.equal(period.length, 12);
  for (const month of period) {
    const rows = csv(month.month + ".csv");
    const part = rows.slice(offset ? 1 : 0).join("\n") + "\n";
    assert(file.startsWith(part, offset));
    offset += part.length;
    const totals = Object.fromEntries(Object.keys(month).map((k) => [k, 0]));
    for (const [member, [start, end]] of eligibility)
      if (start <= month.month && month.month <= end) {
        totals.lives++;
        if (!costs.has(member)) costs.set(member, 0);
      }
    let previous;
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r].split(",");
      const [
        id,
        member,
        date,
        status,
        original,
        drug,
        cls,
        group,
        channel,
        network,
      ] = row;
      const key = Number(id.slice(1));
      assert(key > 0 && ids[key] === 0);
      ids[key] = 1;
      const [start, end] = eligibility.get(member);
      assert(
        date.startsWith(month.month) &&
          date.slice(0, 7) >= start &&
          date.slice(0, 7) <= end,
      );
      const amounts = row.slice(12, 20).map(Number);
      const [ingredient, fee, copay, plan, earned, received, admin, net] =
        amounts;
      assert(amounts.every(Number.isSafeInteger));
      assert.equal(ingredient + fee - copay, plan);
      assert.equal(plan + admin - received, net);
      const sign = { Paid: 1, Reversal: -1, Rejected: 0 }[status];
      if (sign < 0) {
        assert.equal(previous[0], original);
        assert.equal(previous[3], "Paid");
        assert.deepEqual(previous.slice(1, 3), row.slice(1, 3));
        assert.deepEqual(previous.slice(5, 12), row.slice(5, 12));
        amounts.forEach((v, j) => assert(v + Number(previous[12 + j]) === 0));
        totals.reversals++;
      } else if (sign === 0) {
        assert(amounts.every((x) => x === 0));
        totals.rejects++;
      }
      previous = row;
      const supply = Number(row[11]);
      totals.events++;
      totals.fills += sign;
      totals.days += supply * sign;
      if (row[22] !== "Specialty") totals.traditional += sign;
      if (row[22] === "Generic") totals.generic += sign;
      if (network !== "Preferred") totals.nonpreferred += sign;
      if (channel === "Mail") totals.mail += sign;
      fields.forEach((f, j) => (totals[f] += amounts[j]));
      totals[group] += net - earned + received;
      totals.rebate += earned - received;
      const g = (groups[group] ??= { events: 0, net: 0, fills: 0 });
      g.events++;
      g.net += net - earned + received;
      g.fills += sign;
      for (const record of [
        (drugs[drug] ??= { net: 0, fills: 0 }),
        (channels[channel] ??= { net: 0, fills: 0 }),
      ]) {
        record.net += net;
        record.fills += sign;
      }
      costs.set(member, costs.get(member) + net);
      if (sign === 1 && !rows[r + 1]?.includes(",Reversal," + id + ",")) {
        users.add(member);
        if (group === "glp1") glp.add(member);
        if (cls === "Lipids" && row[22]==="Generic") {
          if (!lipid.has(member)) lipid.set(member, []);
          lipid.get(member).push([Date.parse(date) / 86400000, supply]);
        }
      }
    }
    assert.deepEqual({ ...totals, month: month.month }, month);
  }
  assert.equal(offset, file.length);
  for (const field of Object.keys(period[0]).filter((k) => k !== "month"))
    assert.equal(
      period.reduce((n, m) => n + m[field], 0),
      y[field],
      field,
    );
  assert.deepEqual(drugs, y.drugs);
  assert.deepEqual(groups, y.groups);
  assert.deepEqual(channels, y.channels);
  assert.equal(users.size, y.users);
  assert.equal(glp.size, y.glpUsers);
  assert.equal(costs.size, y.eligible);
  assert.equal(
    [...costs.values()]
      .sort((a, b) => b - a)
      .slice(0, Math.ceil(costs.size * 0.01))
      .reduce((a, b) => a + b),
    y.top1,
  );
  let usersPdc = 0,
    window = 0,
    covered = 0;
  for (const [member, events] of lipid) {
    const end = eligibility.get(member)[1].split("-").map(Number);
    const limit =
      Math.min(Date.UTC(+year + 1, 0), Date.UTC(end[0], end[1])) / 86400000;
    const first = events[0][0];
    if (events.length < 2 || limit - first < 90) continue;
    usersPdc++;
    window += limit - first;
    let next = first;
    for (const [day, supply] of events) {
      next = Math.max(day, next);
      const days = Math.max(0, Math.min(supply, limit - next));
      covered += days;
      next += days;
    }
  }
  assert.deepEqual(
    [usersPdc, window, covered],
    [y.maintenanceUsers, y.pdcWindow, y.pdcDays],
  );
  console.log(year, y.events, "events verified · net cents", y.net);
}
assert.equal(ids.indexOf(0, 1), -1);
