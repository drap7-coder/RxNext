// Validate the known one-person result before processing the larger employer.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parseFile } from "../src/lib/claims/synthetic.mjs";
import { offers, screenClaims } from "../src/lib/claims/interventions.mjs";

function report(control, year) {
  const dir = control==="audit" ? "public/audit-test/" : control ? "public/glp1-test/" : "public/experience/";
  const roster = new Map(readFileSync(dir+"members.csv","utf8").trim().split("\n").slice(1).map(line=>{
    const [id,,,,,first,last] = line.split(",");
    return [id, {first,last}];
  }));
  const amounts = () => ({fills:0,current:0,alternative:0,saving:0});
  const byId = new Map(), eligible = new Set(), seen = new Set();
  let overlaps = 0, totalFills = 0;
  for (let m=1; m<=12; m++) {
    const month = year+"-"+String(m).padStart(2,"0");
    const file = dir+month+".csv";
    const csv = control ? readFileSync(file,"utf8") : gunzipSync(readFileSync(file+".gz")).toString();
    const {fills,rows} = screenClaims(parseFile(csv,month,control));
    totalFills += fills;
    if (control===true) {
      assert.equal(rows.length,1);
      assert.equal(rows[0].id,"glp1");
      assert.deepEqual([rows[0].current,rows[0].alternative,rows[0].saving],[100000,90000,10000]);
    }
    for (const r of rows) {
      const coverage = roster.get(r.member);
      assert(coverage && coverage.first <= month && coverage.last >= month);
      assert(!seen.has(r.claim) && Object.hasOwn(offers,r.id));
      seen.add(r.claim);
      eligible.add(r.member);
      if (r.candidates > 1) overlaps++;
      if (!byId.has(r.id)) byId.set(r.id, {id:r.id,...amounts(),members:new Set(),months:{},firstFills:0});
      const item = byId.get(r.id);
      item.members.add(r.member);
      if (r.refill===0) item.firstFills++;
      const bucket = item.months[month] ??= {...amounts(), month};
      for (const agg of [item,bucket]) {
        agg.fills++;
        agg.current += r.current;
        agg.alternative += r.alternative;
        agg.saving += r.saving;
      }
    }
  }
  // Count each distinct set of winning interventions once per member.
  // Any selection can be unioned exactly without shipping identifiers to the UI.
  const cohorts = new Map();
  for (const member of eligible) {
    const ids = [...byId.values()].filter(o=>o.members.has(member)).map(o=>o.id).sort();
    const key = ids.join(",");
    const cohort = cohorts.get(key) ?? {ids, count:0};
    cohort.count++;
    cohorts.set(key,cohort);
  }
  const coverage = [...cohorts.values()];
  assert.equal(coverage.reduce((n,c)=>n+c.count,0),eligible.size);
  for (const o of byId.values())
    assert.equal(coverage.reduce((n,c)=>n+(c.ids.includes(o.id)?c.count:0),0),o.members.size);
  const items = [...byId.values()].sort((a,b)=>b.saving-a.saving).map(item=>{
    assert.equal(item.current-item.alternative,item.saving);
    return {...item, members:item.members.size, months:Object.values(item.months)};
  });
  const saving = items.reduce((s,x)=>s+x.saving,0);
  assert.equal(items.reduce((s,x)=>s+x.fills,0),seen.size);
  if (control===true) assert.equal(saving,120000);
  console.log(control==="audit"?"Audit":control?"Control":"Summit",year,{totalFills,members:eligible.size,matched:seen.size,overlaps,saving});
  console.table(items.map(({id,members,fills,current,alternative,saving})=>({id,members,fills,current,alternative,saving})));
  return {totalFills,members:eligible.size,matched:seen.size,overlaps,saving,items,coverage};
}
report(true,2023);
const control = report(true,2024);
const audit=report("audit",2024);
assert.equal(audit.matched,21);
assert.equal(audit.totalFills,24);
if (!process.argv.includes("--control-only")) {
  const summit = report(false,2024);
  const actual = JSON.parse(readFileSync("src/lib/experience.json","utf8")).years[1];
  assert.equal(summit.totalFills,actual.fills);
  // This agreement has an administration discount available on every fill.
  assert.equal(summit.matched,actual.fills);
  assert.equal(summit.members,actual.users);
  assert.equal(summit.items.reduce((sum,item)=>sum+item.current,0),actual.net);
  assert.equal(summit.items.reduce((sum,item)=>sum+item.alternative,0),actual.net-summit.saving);
  const file = "src/lib/screens.json";
  const data = JSON.stringify({control,summit,audit},null,2)+"\n";
  if (process.argv.includes("--check")) assert(readFileSync(file,"utf8")===data,"Opportunity summary drift");
  else writeFileSync(file,data);
}
