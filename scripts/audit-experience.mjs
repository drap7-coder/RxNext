// Independent readback from the downloadable files. All money stays in cents.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
const { years, months } = JSON.parse(readFileSync("src/lib/experience.json"));
const csv = (file) =>
  (file === "members.csv"
    ? readFileSync("public/experience/" + file, "utf8")
    : gunzipSync(readFileSync("public/experience/" + file + ".gz")).toString())
    .trimEnd()
    .split("\n");
const eligibility = new Map();
for (const line of csv("members.csv").slice(1)) {
  const [member, , , , , start, end] = line.split(",");
  assert(start <= end && !eligibility.has(member));
  eligibility.set(member, [start, end]);
}
assert.equal(eligibility.size, 25000);
const roster = [...eligibility.values()];
assert.equal(roster.filter(([start])=>start !== "2023-01").length, 2000);
assert.equal(roster.filter(([,end])=>end !== "2024-12").length, 2000);
const withTransactions = new Set();
let eventCount = 0;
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
  const accounts = new Map();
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
    assert.equal(totals.lives, 23000);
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
      eventCount++;
      withTransactions.add(member);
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
      // Independent CB-23 check from exported inputs. Deliberately do not
      // call the pricing engine. Undo both counters on a linked reversal.
      const [tier, awp, ceiling, deductible, pa, rate] = row.slice(25);
      assert.equal(row.length,39);
      const [flat,coins,discountPct,effective,expected,expectedCredit,variance,compliance]=row.slice(31);
      assert.equal(+flat + +coins + +deductible,copay);
      assert.equal(tier==="Specialty"?+flat:+coins,0);
      assert.equal(+expected,ingredient);
      assert.equal(+expectedCredit,earned);
      assert.equal(+variance,0);
      assert.equal(compliance,sign===1?"Matched":status);
      if(sign) assert.equal(+effective,Math.round((+awp-Math.abs(ingredient))*10000/+awp)/100);
      const account = accounts.get(member) || { date:"", paid:0, deductible:0 };
      assert(account.date <= date);
      account.date = date;
      accounts.set(member,account);
      const limit = channel === "Retail" && +row[11] < 84 ? 30 : 90;
      const requiresPA = cls === "GLP-1" || row[22] === "Specialty";
      assert.equal(pa, requiresPA ? (row[21] === "Prior authorization" ? "Missing" : "Approved") : "Exempt");
      if (!sign) {
        assert.equal(+deductible,0);
        assert(["Prior authorization","Coverage check","Days supply limit"].includes(row[21]));
        if (row[21] === "Prior authorization") assert(requiresPA);
        if (row[21] === "Days supply limit") assert(+row[11] > limit);
      } else if (sign > 0) {
        assert(+row[11] <= limit);
        const generic = tier === "Generic", special = tier === "Specialty";
        const discount = (generic ? 8200 : special ? 1600 : 1800)
          + (channel === "Mail" ? 300 : 0) - (network === "Preferred" ? 0 : 150);
        assert.equal(+discountPct,discount/100);
        assert.equal(ingredient,Math.min(+ceiling, Math.round(+awp*(10000-discount)/10000)));
        assert.equal(fee, special ? 350 : channel === "Mail" ? 50 : 135);
        const allowed = ingredient + fee;
        const room = 200000 - account.paid;
        const ded = generic ? 0 : Math.min(7500-account.deductible,room,allowed);
        assert.equal(+deductible,ded);
        const share = special ? Math.min(12500,Math.round((allowed-ded)/5)) :
          (generic ? 900 : tier === "Preferred brand" ? 4200 : 7500) * (+row[11]>=84 ? 2.5 : 1);
        assert.equal(copay, Math.min(allowed,room,ded+share));
        assert.equal(admin,175);
        assert.equal(earned,Math.round(ingredient * +rate / 10000));
        assert.equal(received, earned);
      } else {
        assert.equal(+deductible,-Number(previous[28]) || 0);
      }
      account.paid += copay;
      account.deductible += +deductible;
      assert(account.paid >= 0 && account.paid <= 200000 && account.deductible >= 0 && account.deductible <= 7500);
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
      totals[group] += net;
      const g = (groups[group] ??= { events: 0, net: 0, fills: 0 });
      g.events++;
      g.net += net;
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

assert.equal(eventCount, ids.length - 1);
console.log("Distinct eligible", eligibility.size, "with events", withTransactions.size,
  "without events", eligibility.size - withTransactions.size, "transactions",eventCount);
