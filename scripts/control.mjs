// Deterministic positive control for the history-backed reporting path.
// One continuously covered fictional employee, no turnover or cost offsets.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { accumulator, controlTerms, price, rejectReason, replay, tiers } from "../src/lib/claims/contract.ts";
import { auditedRow, controlMember, field, header, parseFile } from "../src/lib/claims/synthetic.mjs";
import { recordEvent, reportingPeriods, summarizeRoster } from "./totals.mjs";

export function buildControl() {
  const dir = "public/glp1-test/";
  mkdirSync(dir + "history", { recursive: true });
  const { months, years } = reportingPeriods();
  const roster = ["member,family,relationship,ageAtEntry,sex,firstMonth,lastMonth",
    controlMember + ",T1,Employee,40,F,2023-01,2024-12"];
  writeFileSync(dir + "members.csv", roster.join("\n") + "\n");
  const csv = rows => [header, ...rows].join("\n") + "\n";
  const history = [];
  const drug = { name: "Ozempic 1mg", type: "Brand", group: "glp1", channel: "Retail", network: "Preferred", supply: 28 };
  for (const [index, year] of years.entries()) {
    const account = accumulator(), tape = [], rows = [];
    const period = String(2023 + index);
    for (const m of months.filter(m => m.month.startsWith(period))) {
      m.lives++;
      year.lives++;
      const flags = 1 | (rows.length === 0 ? 64 : 0); // Preferred brand, retail 30
      const awp = 100000, ceiling = 100000, rebateBps = 0;
      assert.equal(rejectReason(true, true, true, drug.supply, 30, true), "");
      const cost = price(controlTerms, account, flags, awp, ceiling, rebateBps);
      const line = auditedRow([
        "R" + (900001 + history.length), controlMember, m.month + "-01", "Paid", "",
        drug.name, "GLP-1", drug.group, drug.channel, drug.network, 3, drug.supply,
        cost.ingredient, cost.fee, cost.memberPaid, cost.plan, cost.earned, cost.received,
        cost.admin, cost.net, rows.length, "", drug.type, "TEST01", "TEST-RX-" + period,
        tiers[1], awp, ceiling, cost.deductible, "Approved", rebateBps,
      ],true);
      writeFileSync(dir + m.month + ".csv", csv([line]));
      recordEvent(m, year, { ...drug, ...cost, sign: 1 });
      rows.push(line);
      history.push(line);
      tape.push(flags, awp, ceiling, rebateBps);
    }
    year.users = year.glpUsers = 1;
    summarizeRoster(year, [year.net]);
    const data = Uint32Array.from(tape);
    const result = replay(data, controlTerms);
    assert.equal(result.net, year.net);
    assert.equal(result.settled, 1200000);
    assert.equal(year.fills, 12);
    if (index === 1) writeFileSync(dir + "replay.bin", data);
    writeFileSync(dir + period + ".csv.gz", gzipSync(csv(rows)));
  }
  const full = csv(history);
  assert.equal(parseFile(full, undefined, true).length, 24);
  writeFileSync(dir + "history/0.csv", full);
  function read(file) {
    const text = readFileSync(dir + file + ".csv", "utf8");
    if (file === "members") return text.trimEnd().split("\n").slice(1);
    const rows = parseFile(text, file, true);
    assert.equal(rows.length, 1);
    assert.equal(+rows[0].split(",")[field.net], 100000);
    return rows;
  }
  return { months, years, read };
}
