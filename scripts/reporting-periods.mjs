import assert from "node:assert/strict";

// Membership masks stay here at build time. Only aggregate counts and monthly
// cost components go into the browser, never individual enrollment or fills.
export function reportingPeriods(months, members) {
  const people = new Map(members.map(([id,,,,, first, last]) => {
    const eligible = months.reduce((mask, { month }, i) =>
      month >= first && month <= last ? mask | (1 << i) : mask, 0);
    return [id, { eligible, users: 0, groups: {} }];
  }));
  const monthly = [];
  function start(month) {
    const bit = 1 << monthly.length;
    const groups = {}, breakdown = {}, active = new Map();
    monthly.push({ groups, breakdown });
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
        const product = g.products[r[5]] ??= [0,0,0];
        product[0] += sign * +r[11];
        product[1] += +r[19] + +r[14];
        product[2] += +r[14];
        if (!active.has(r[1])) active.set(r[1], {});
        const filled = active.get(r[1]);
        filled[id] = (filled[id] || 0) + sign;
      },
      close() {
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
  function finish(years) {
    const counts = {};
    for (let start = 0; start < months.length; start++) {
      for (let end = start; end < Math.min(start + 12, months.length); end++) {
        const mask = ((1 << (end - start + 1)) - 1) << start;
        const c = counts[start + "-" + end] = { eligible:0, users:0, groups:{} };
        for (const p of people.values()) {
          if (p.eligible & mask) c.eligible++;
          if (!(p.users & mask)) continue;
          c.users++;
          for (const id in p.groups)
            if (p.groups[id] & mask) c.groups[id] = (c.groups[id] || 0) + 1;
        }
        if (start % 12 === 0 && end === start + 11) {
          const y = years[start / 12];
          assert.equal(c.users, y.users);
          assert.equal(c.eligible, y.eligible);
          assert.equal(c.groups.glp1, y.glpUsers);
        }
      }
    }
    return {monthly, counts};
  }
  return {start, finish};
}
