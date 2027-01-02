// Read the released CSV schema, independent of the simulation's running totals.
import { readFileSync, writeFileSync } from "node:fs";
import { dimension } from "../src/lib/claims/synthetic.mjs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { reportingPeriods } from "./reporting-periods.mjs";
import { buildAuditEmployer } from "./audit-employer.mjs";
import { buildControl } from "./control.mjs";
const readSummit = (f) =>
  (f === "members"
    ? readFileSync("public/experience/members.csv", "utf8")
    : gunzipSync(readFileSync("public/experience/" + f + ".csv.gz")).toString())
    .trimEnd()
    .split("\n")
    .slice(1);

function analyze({ years, months }, read) {
const members = read("members").map((line) => line.split(","));
const attribution = [];
const periods = reportingPeriods(months, members);
const results = years.map((y, index) => {
  const year = String(2023 + index);
  const people = new Map(
    members
      .filter((r) => r[5].slice(0, 4) <= year && r[6].slice(0, 4) >= year)
      .map((r) => [r[0], { gross: 0, net: 0, fills: 0, special: 0, rare: 0 }]),
  );
  const breakdown = {type:{},tier:{},class:{},lane:{},network:{},drug:{},reason:{}};
  // Keep only aggregates in the client. Reverse days and fills once, money is already signed.
  const groups = {};
  const pools = {},
    classes = {},
    prices = {};
  let specialtyMonths = 0,
    brandDays = 0,
    brandCost = 0;
  for (const m of months.filter((x) => x.month.startsWith(year))) {
    const active = new Map();
    const period = periods.start(m);
    for (const line of read(m.month)) {
      const r = line.split(",");
      const sign = { Paid: 1, Reversal: -1, Rejected: 0 }[r[3]];
      period.record(r, sign);
      for (const key of sign ? ["type","tier","class","lane","network","drug"] : ["reason"]) {
        const label = dimension(r,key);
        period.category(key, label, r, sign);
        const item = breakdown[key][label] ??= {fills:0,net:0,days:0,awp:0,ingredient:0,month:""};
        item.fills += sign || 1;
        item.net += +r[19];
        item.days += sign * +r[11];
        item.awp += sign * +r[26];
        item.ingredient += +r[12];
        item.month = m.month;
      }
      if (!sign) continue;
      const person = people.get(r[1]);
      const gross = Number(r[12]) + Number(r[13]);
      const type = r[22],
        drug = r[5];
      const group = groups[r[7]] ??= { members: new Map(), products: {} };
      group.members.set(r[1], (group.members.get(r[1]) || 0) + sign);
      const product = group.products[drug] ??= { days: 0, combined: 0, member: 0, month: "" };
      product.days += sign * Number(r[11]);
      product.combined += gross + Number(r[18]) - Number(r[16]);
      product.member += Number(r[14]);
      product.month = m.month;
      person.gross += gross;
      person.net += Number(r[19]);
      person.fills += sign;
      if (type === "Specialty") {
        person.special += sign;
        active.set(r[1], (active.get(r[1]) || 0) + sign);
      }
      if (drug.startsWith("Trikafta")) person.rare += sign;
      if (type !== "Generic") {
        brandDays += sign * Number(r[11]);
        brandCost += gross;
        const bucket =
          r[8] === "Retail" && Number(r[11]) >= 84 ? "Retail90" : r[8];
        const pool = (pools[bucket] ??= { fills: 0, earned: 0, received: 0 });
        pool.fills += sign;
        pool.earned += Number(r[16]);
        pool.received += Number(r[17]);
      }
      const t = (classes[type] ??= { fills: 0, ingredient: 0, gross: 0 });
      t.fills += sign;
      t.ingredient += Number(r[12]);
      t.gross += gross;
      const price = (prices[drug] ??= {
        fills: 0,
        ingredient: 0,
        days: 0,
        gross: 0,
      });
      price.fills += sign;
      price.ingredient += Number(r[12]);
      price.days += sign * Number(r[11]);
      price.gross += gross;
    }
    period.close();
    specialtyMonths += [...active.values()].filter((n) => n > 0).length;
  }
  const population = [...people.values()];
  const sum = (table, key) =>
    Object.values(table).reduce((n, x) => n + x[key], 0);
  const summary = {};
  for (const [id, { members, products }] of Object.entries(groups)) {
    assert.equal(sum(products, "combined") - sum(products, "member"), y[id]);
    assert.equal([...members.values()].reduce((a,b) => a+b, 0), y.groups[id].fills);
    const users = [...members.values()].filter(n => n > 0).length;
    if (id === "glp1") assert.equal(users, y.glpUsers);
    summary[id] = { users, products };
  }
  const products = Object.values(groups).flatMap(g => Object.values(g.products));
  assert.equal(sum(products, "days"), y.days);
  assert.equal(sum(products, "member"), y.memberPaid);
  assert.equal(sum(products, "combined") - y.memberPaid, y.net);
  attribution.push(summary);
  assert.equal(population.length, y.eligible);
  assert.equal(sum(classes, "gross"), y.ingredient + y.fee);
  assert.equal(sum(prices, "fills"), y.fills);
  assert.equal(sum(pools, "earned"), y.earned);
  assert.equal(sum(pools, "received"), y.received);
  assert.equal(classes.Specialty?.fills ?? 0, y.channels.Specialty?.fills ?? 0);
  assert.equal(population.filter((p) => p.fills > 0).length, y.users);
  assert.equal(sum(population, "net"), y.net);
  const net = population.map((p) => p.net).sort((a, b) => b - a);
  const top = (percent) =>
    net
      .slice(0, Math.ceil((net.length * percent) / 100))
      .reduce((s, n) => s + n, 0);
  assert.equal(top(1), y.top1);
  const thresholds = [1000, 2000, 5000, 10000].map(
    (t) => population.filter((p) => p.gross >= 100 * t).length,
  );
  const distribution = [0, 1, 5, 12, 24, 52].map(
    (lo, i, a) =>
      population.filter(
        (p) => p.fills >= lo && p.fills < (a[i + 1] ?? Infinity),
      ).length,
  );
  const topFiveGross = Object.values(prices)
    .sort((a, b) => b.gross - a.gross)
    .slice(0, 5)
    .reduce((s, t) => s + t.gross, 0);
  for (const [key,items] of Object.entries(breakdown)) {
    assert.equal(sum(items,"fills"),key === "reason" ? y.rejects : y.fills);
    assert.equal(sum(items,"net"),key === "reason" ? 0 : y.net);
  }
  const out = {
    breakdown,
    specialtyMonths,
    specialtyUsers: population.filter((p) => p.special > 0).length,
    rareUsers: population.filter((p) => p.rare > 0).length,
    brandDays,
    brandCost,
    topFiveGross,
    top5: top(5),
    top10: top(10),
    thresholds,
    distribution,
    pools,
    classes,
    prices,
  };
  console.log(year, JSON.stringify({ ...out, breakdown: undefined, prices: undefined }));
  return out;
});
return { results, attribution, periods: periods.finish(years) };
}

function publish(file, data) {
  const path = "src/lib/" + file + ".json";
  const output = JSON.stringify(data, null, file.endsWith("-periods") ? 0 : 2) + "\n";
  if (process.argv.includes("--check"))
    assert.equal(readFileSync(path, "utf8") === output, true, file + " metrics changed. Run npm run experience.");
  else writeFileSync(path, output);
}


if (!process.argv.includes("--control-only")) {
  const summit = JSON.parse(readFileSync("src/lib/experience.json"));
  const { results, attribution, periods } = analyze(summit, readSummit);
  publish("summit-periods", periods);
  publish("pressure", results);
  publish("attribution", attribution);
}
const control = buildControl();
const { results, attribution, periods } = analyze(control, control.read);
publish("control-periods", periods);
publish("control", { decemberSample: control.read("2024-12")[0], months: control.months, years: control.years, pressure: results, attribution });

const audit=buildAuditEmployer();
const checked=analyze(audit,audit.read);
publish("audit-periods",checked.periods);
publish("audit-employer",{decemberSample:audit.read("2024-12")[0],months:audit.months,years:audit.years,
  exceptions:audit.exceptions,pressure:checked.results,attribution:checked.attribution});
