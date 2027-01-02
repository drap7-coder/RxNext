import {field} from "../src/lib/claims/synthetic.mjs";
import assert from "node:assert/strict";

// Membership masks stay here at build time. Only aggregate counts and monthly
// cost components go into the browser, never individual enrollment or fills.
export function reportingPeriods(months, members) {
  const people = new Map(members.map(([id,,,,, first, last]) => {
    const eligible = months.reduce((mask, { month }, i) =>
      month >= first && month <= last ? mask | (1 << i) : mask, 0);
    return [id, { eligible, users: 0, groups: {}, costs:new Float64Array(months.length) }];
  }));
  const monthly = [], typeByDrug = {};
  function start(month) {
    const i = monthly.length;
    const bit = 1 << i;
    const groups = {}, breakdown = {}, active = new Map();
    const sharing={deductible:0,copay:0,coinsurance:0};
    monthly.push({ groups, breakdown, sharing });
    return {
      category(key, label, r, sign) {
        const table = breakdown[key] ??= {};
        const x = table[label] ??= [0,0,0,0,0];
        x[0] += sign || 1;
        x[1] += +r[19];
        x[2] += sign * +r[11];
        x[3] += sign * +r[26];
        x[4] += +r[12];
      },
      record(r, sign) {
        const id = r[7];
        const g = groups[id] ??= { events:0, fills:0, products:{} };
        g.events++;
        g.fills += sign;
        if (!sign) return;
        sharing.deductible+=+r[field.deductible];
        sharing.copay+=+r[field.copay];
        sharing.coinsurance+=+r[field.coinsurance];
        people.get(r[1]).costs[i] += Number(r[19]);
        // The fixture has a stable drug type per product. Stop if that changes
        // rather than allocating a product to two spend categories.
        assert(["Generic","Brand","Specialty"].includes(r[22]));
        typeByDrug[r[5]] ??= r[22];
        assert.equal(typeByDrug[r[5]],r[22]);
        const product = g.products[r[5]] ??= [0,0,0];
        product[0] += sign * +r[11];
        product[1] += +r[19] + +r[14];
        product[2] += +r[14];
        if (!active.has(r[1])) active.set(r[1], {});
        const filled = active.get(r[1]);
        filled[id] = (filled[id] || 0) + sign;
      },
      close() {
        assert.equal(sharing.deductible+sharing.copay+sharing.coinsurance,month.memberPaid);
        for (const [member, filled] of active) {
          const p = people.get(member);
          for (const [id, fills] of Object.entries(filled)) {
            assert(fills >= 0, "Reversals must be matched in the service month");
            if (!fills) continue;
            assert(p.eligible & bit);
            p.users |= bit;
            p.groups[id] = (p.groups[id] || 0) | bit;
          }
        }
        for (const [id, g] of Object.entries(groups))
          assert.equal(Object.values(g.products).reduce((sum, [, total, member]) => sum + total - member, 0), month[id]);
        for (const [key, table] of Object.entries(breakdown)) {
          assert.equal(Object.values(table).reduce((n,x)=>n+x[0],0), key === "reason" ? month.rejects : month.fills);
          assert.equal(Object.values(table).reduce((n,x)=>n+x[1],0), key === "reason" ? 0 : month.net);
        }
      },
    };
  }
  // Count membership transitions once per person, including overlapping rolling
  // windows. Distinguish changes in coverage from changes in utilization.
  function movements(before, after) {
    const out = { sharedUsers:0, entrantsWithFills:0, exitsWithFills:0,
      sharedEligible:0 };
    for (const {eligible,users} of people.values()) {
      if ((users & before) && (users & after)) out.sharedUsers++;
      if ((eligible & before) && (eligible & after)) out.sharedEligible++;
      else if (eligible & after) {
        if (users & after) out.entrantsWithFills++;
      } else if (eligible & before) {
        if (users & before) out.exitsWithFills++;
      }
    }
    return out;
  }
  function finish(years) {
    const counts = {}, flows = {};
    for (let start = 0; start < months.length; start++) {
      const running = new Float64Array(people.size);
      for (let end = start; end < Math.min(start + 12, months.length); end++) {
        const mask = ((1 << (end - start + 1)) - 1) << start;
        const c = counts[start + "-" + end] = { eligible:0, users:0, groups:{} };
        const ranked = new Float64Array(people.size);
        let i = 0;
        for (const p of people.values()) {
          running[i] += p.costs[end];
          if (p.eligible & mask) ranked[c.eligible++] = running[i];
          i++;
          if (!(p.users & mask)) continue;
          c.users++;
          for (const id in p.groups)
            if (p.groups[id] & mask) c.groups[id] = (c.groups[id] || 0) + 1;
        }
        // Re-rank the eligible population in each span. Only the sum leaves the build.
        const ordered = ranked.subarray(0,c.eligible).sort();
        c.top1 = ordered.subarray(-Math.ceil(c.eligible/100)).reduce((n,v)=>n+v,0);
        // Calendar spans compare to the prior year, earlier rolling windows to 2023.
        if (start >= 12 || (start > 0 && end === start + 11)) {
          flows[start+"-"+end] = movements(start >= 12 ? mask >>> 12 : (1 << 12)-1, mask);
        }
        if (start % 12 === 0 && end === start + 11) {
          const y = years[start / 12];
          assert.equal(c.top1, y.top1);
          assert.equal(c.users, y.users);
          assert.equal(c.eligible, y.eligible);
          assert.equal(c.groups.glp1, y.glpUsers);
        }
      }
    }
    return {monthly, counts, flows, typeByDrug};
  }
  return {start, finish};
}
