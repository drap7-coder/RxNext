import { expect, it } from "vitest";
import { explain } from "./attribution";
import { compare, initial, selection, type Selection } from "./periods";
import { audit, summit, control, clientSnapshot } from "./employer";
import pressure from "./pressure.json";

it("uses the two complete plan years on first visit and invalid session state", () => {
  for(const value of ["","bad/0/11","custom/6/3","rolling/0/12","ytd/0/-1","custom/1.5/2"]) {
    expect(selection(value)).toEqual(initial);
  }
  const p = compare(summit,initial);
  expect(p.caption).toBe("Jan–Dec 2024 vs Jan–Dec 2023");
  expect(p.history.current).toBe(summit.current);
  expect(p.history.prior).toBe(summit.prior);
  expect(p.mix.breakdown).toEqual(pressure[1].breakdown);
  expect(p.oldMix.breakdown).toEqual(pressure[0].breakdown);
});

it("reconciles every supported span, metric breakdown and cost driver to monthly claims", () => {
  const cases: Selection[] = [initial];
  for (let end=0;end<12;end++) {
    cases.push({mode:"rolling",start:0,end},{mode:"ytd",start:0,end});
    for (let start=0;start<=end;start++) cases.push({mode:"custom",start,end});
  }
  for (const report of [summit,control,audit]) for (const settings of cases) {
    const p = compare(report, settings);
    const {current,prior,groups} = p.history;
    for (const [i,year] of [prior,current].entries()) {
      const expected = p.months.slice(i*p.length,(i+1)*p.length);
      for(const k of ["net","plan","earned","memberPaid","lives","fills","days","events","rejects"] as const)
        expect(year[k]).toBe(expected.reduce((sum,m)=>sum+m[k],0));
      expect(year.users).toBeLessThanOrEqual(year.eligible);
      expect(year.net).toBe(year.plan+year.admin-year.earned);
      expect(year.eligible).toBeGreaterThanOrEqual(report.employer.lives);
      const member = i ? p.sharing : p.oldSharing;
      expect(member.deductible+member.copay+member.coinsurance).toBe(year.memberPaid);
      const mix = (i ? p.mix : p.oldMix).breakdown;
      for(const [facet,table] of Object.entries(mix)) {
        const rows = Object.values(table);
        const reject = facet==="reason";
        expect(rows.reduce((n,r)=>n+r.net,0)).toBe(reject ? 0 : year.net);
        expect(rows.reduce((n,r)=>n+r.fills,0)).toBe(reject ? year.rejects : year.fills);
        expect(rows.every(r=>expected.some(m=>m.month===r.month))).toBe(true);
      }
    }
    let delta = 0;
    for (const g of groups) {
      const {detail} = explain(g,p.history,p.attribution);
      expect(detail.change).toBe(current[g]-prior[g]);
      delta += detail.change;
    }
    expect(delta).toBe(current.net-prior.net);
    const data=clientSnapshot(report.employer,p.history,p.length);
    expect(data.delta*p.length*100).toBeCloseTo(delta,4);
    expect(data.opportunities).toEqual(clientSnapshot(report.employer).opportunities);
  }
});

it("counts repeat users once and leaves annual repricing intact", () => {
  const p = compare(control,selection("ytd/0/5"));
  expect(p.caption).toBe("Jan–Jun 2024 vs Jan–Jun 2023");
  for(const y of [p.history.current,p.history.prior])
    expect(y).toMatchObject({net:600000,eligible:1,users:1,lives:6,glpUsers:1,fills:6});
  expect(p.history.portfolio.items[0].saving).toBe(120000);
  const q = compare(summit,selection("custom/3/5"));
  expect(q.caption).toBe("Apr–Jun 2024 vs Apr–Jun 2023");
  expect(q.history.current.lives).toBe(69000);
  expect(q.history.current.users).toBeLessThan(q.history.current.fills);
});

it("shows only complete 12-month windows and declares overlap with the baseline", () => {
  const r = compare(summit,selection("rolling/0/5"));
  expect(r.caption).toBe("Jul 2023–Jun 2024 vs Jan–Dec 2023");
  expect(r.overlap).toBe(6);
  expect(r.rolling).toHaveLength(13);
  for (let i=0;i<12;i++) {
    const a=r.months[i], b=r.months[i+12];
    expect(a.month.slice(-2)).toBe(b.month.slice(-2));
    expect(a.month===b.month).toBe(i<6);
  }
  for (const [i,point] of r.rolling.entries()) {
    const history = i ? compare(summit,selection("rolling/0/"+(i-1))).history.current : summit.prior;
    expect(point).toMatchObject({net:history.net,lives:history.lives,users:history.users,fills:history.fills});
  }
});
