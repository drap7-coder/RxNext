import audit from "./audit-periods.json";
import control from "./control-periods.json";
import summit from "./summit-periods.json";
import type { Group, ReportYear, ReportingHistory } from "./employer";
import type { Period } from "./attribution";
import type pressure from "./pressure.json";

export const modes = { annual:"Current vs prior 12", rolling:"Rolling 12", ytd:"YTD", custom:"Custom" };
export type Mode = keyof typeof modes;
export type Selection = { mode: Mode; start: number; end: number };
export const initial: Selection = { mode:"annual", start:0, end:11 };
export const monthNames = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
export const monthLabel = (month: string) => monthNames[Number(month.slice(5))-1]+" "+month.slice(0,4);

type Category = { fills:number; net:number; days:number; awp:number; ingredient:number; month:string };
type Facet = keyof typeof pressure[number]["breakdown"];
export type Breakdown = Record<Facet, Record<string, Category>>;
export type Mix = { breakdown: Breakdown };
type Counts = { eligible:number; users:number; top1:number; groups:Partial<Record<Group, number>> };
type Monthly = {
  sharing:{deductible:number;copay:number;coinsurance:number};
  breakdown: Partial<Record<Facet, Record<string, number[]>>>;
  groups: Partial<Record<Group, {events:number; fills:number; products:Record<string, number[]>}>>;
};
type Index = { typeByDrug: Record<string,string>; monthly: Monthly[]; counts: Record<string, Counts>;
  flows: Record<string, typeof summit.flows["12-23"]> };
export type MetricInputs = Pick<ReportYear,"net"|"lives"|"users"|"generic"|"traditional"|"glp1"|"eligible"|"memberPaid"|"top1"> &
  {specialtyNet:number};
type Month = ReportingHistory["months"][number];

export function selection(raw: string): Selection {
  const [mode, a, b] = raw.split("/");
  const start = Number(a), end = Number(b);
  if (!Object.hasOwn(modes,mode) || !Number.isInteger(start) || !Number.isInteger(end)
      || start < 0 || start > end || end > 11 || mode === "annual") return initial;
  return {mode:mode as Mode, start:mode==="custom" ? start : 0, end};
}

function interval(report: ReportingHistory, index: Index, from:number, to:number) {
  const months = report.months.slice(from, to+1);
  const count = index.counts[from+"-"+to];
  const breakdown: Breakdown = {type:{},tier:{},class:{},lane:{},network:{},drug:{},reason:{}};
  const attribution: Partial<Record<Group, Period>> = {};
  const groups: ReportYear["groups"] = {};
  const totals = { ...months[0] };
  const sharing={deductible:0,copay:0,coinsurance:0};
  for (const [i, m] of months.entries()) {
    if (i) for (const key of Object.keys(m) as (keyof Month)[])
      if (key !== "month") totals[key] += m[key];
    const row = index.monthly[from+i];
    sharing.deductible+=row.sharing.deductible;
    sharing.copay+=row.sharing.copay;
    sharing.coinsurance+=row.sharing.coinsurance;
    for (const facet of Object.keys(row.breakdown) as Facet[]) {
      for (const [name, [fills, net, days, awp, ingredient]] of Object.entries(row.breakdown[facet]!)) {
        const item = breakdown[facet][name] ??= {fills:0,net:0,days:0,awp:0,ingredient:0,month:""};
        item.fills += fills;
        item.net += net;
        item.days += days;
        item.awp += awp;
        item.ingredient += ingredient;
        item.month = m.month;
      }
    }
    for (const id of report.groups) {
      const g = row.groups[id];
      if (!g) continue;
      const summary = groups[id] ??= {fills:0, net:0, events:0};
      summary.events += g.events;
      summary.fills += g.fills;
      summary.net += m[id];
      const details: Period = attribution[id] ??= {users:count.groups[id] ?? 0, products:{}};
      for (const [name, [days, combined, member]] of Object.entries(g.products)) {
        const p = details.products[name] ??= {days:0,combined:0,member:0,month:""};
        p.days += days;
        p.combined += combined;
        p.member += member;
        p.month = m.month;
      }
    }
  }
  const channels: ReportYear["channels"] = {};
  for (const [name, r] of Object.entries(breakdown.lane)) {
    const key = name.startsWith("Retail") ? "Retail" : name;
    const channel = channels[key] ??= {fills:0,net:0};
    channel.fills += r.fills;
    channel.net += r.net;
  }
  // Adherence is published only in full calendar-year reports.
  const summary: ReportYear = from===0 && to===11 ? report.prior : from===12 && to===23 ? report.current : {
    ...totals, users:count.users, eligible:count.eligible, glpUsers:count.groups.glp1 ?? 0,
    channels, groups, drugs:breakdown.drug, pdcDays:0, pdcWindow:0, maintenanceUsers:0, top1:count.top1,
  };
  const first=months[0].month, last=months.at(-1)!.month;
  const label = first===last ? monthLabel(first) :
    (first.slice(0,4)===last.slice(0,4) ? monthNames[from%12] : monthLabel(first))+"–"+monthLabel(last);
  return { summary, sharing, attribution, mix:{breakdown}, months, label };
}

export function compare(report:ReportingHistory, settings:Selection) {
  const {mode, start, end} = settings;
  const index:Index = report.audit ? audit : report.control ? control : summit;
  const to = 12 + end;
  const from = mode==="rolling" ? to-11 : 12+start;
  const length = to-from+1;
  const baseline = mode==="rolling" ? 0 : from-12;
  const a = interval(report,index,baseline,baseline+length-1);
  const b = interval(report,index,from,to);
  const prior = a.summary, current = b.summary;
  const full = from===12 && to===23;
  const trend = (current.net/current.lives)/(prior.net/prior.lives)-1;
  const history:ReportingHistory = {
    ...report, prior, current,
    employer:{...report.employer, trendPercent:trend*100},
    annualDelta:(id:Group)=>(current[id]-prior[id])/100,
    trendImpact:(id:Group)=>100*(current[id]/current.lives-prior[id]/prior.lives)/(prior.net/prior.lives),
  };
  // Align calendar months for drilldowns. Shared months in a rolling window
  // compare to themselves, leaving just the months entering and leaving.
  const aligned = b.months.map(m=>a.months.find(base=>base.month.slice(5)===m.month.slice(5))!);
  function inputs(first:number,last:number):MetricInputs {
    const {users,eligible,top1} = index.counts[first+"-"+last];
    const sum = {net:0, fills:0, lives:0, generic:0, traditional:0, specialtyNet:0,
      users, eligible, top1, glp1:0, memberPaid:0};
    for (let i=first;i<=last;i++) {
      const m = report.months[i];
      for (const key of ["net","fills","lives","generic","traditional","glp1","memberPaid"] as const) sum[key]+=m[key];
      // Specialty includes adalimumab as well as the other specialty cost driver.
      sum.specialtyNet += index.monthly[i].breakdown.type?.Specialty?.[1] ?? 0;
    }
    return sum;
  }
  const pairedMonths = [...aligned,...b.months];
  const rolling = mode==="rolling" ? report.months.slice(11).map((m,i)=>({
    month:m.month, ...inputs(i,i+11),
  })) : [];
  return {
    typeByDrug:index.typeByDrug,sharing:b.sharing,oldSharing:a.sharing,
    flows:index.flows[from+"-"+to],
    monthly:pairedMonths.map(m=>{
      const i=report.months.indexOf(m);
      return inputs(i,i);
    }),
    settings, history, rolling, length, full, overlap:Math.max(0,baseline+length-from),
    currentLabel:b.label, priorLabel:a.label, caption:b.label+" vs "+a.label,
    months:pairedMonths, endMonth:b.months.at(-1)!.month,
    mix:b.mix, oldMix:a.mix, attribution:[a.attribution,b.attribution],
  };
}
export type Comparison = ReturnType<typeof compare>;
