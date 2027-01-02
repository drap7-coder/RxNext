// AT-24 is an independent fictional invoice. Do not generate billed amounts
// with price() or the audit calculator. Only replay the agreement as a check.
import assert from "node:assert/strict";
import { mkdirSync,readFileSync,writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { baseline,replay } from "../src/lib/claims/contract.ts";
import { auditedRow,field,header,parseFile } from "../src/lib/claims/synthetic.mjs";
import { recordEvent,reportingPeriods,summarizeRoster } from "./totals.mjs";

export function buildAuditEmployer(){
  const dir="public/audit-test/";
  mkdirSync(dir+"history",{recursive:true});
  const {months,years}=reportingPeriods();
  const roster=["member,family,relationship,ageAtEntry,sex,firstMonth,lastMonth",
    "A00001,A1,Employee,44,F,2023-01,2024-12","A00002,A2,Employee,51,M,2023-01,2024-12"];
  writeFileSync(dir+"members.csv",roster.join("\n")+"\n");
  const csv=rows=>[header,...rows].join("\n")+"\n";
  const history=[], exceptions=[];
  for(const [index,year] of years.entries()){
    const period=String(2023+index);
    const costs=[0,0], tapes=[[],[]], rows=[];
    for(const [i,m] of months.filter(x=>x.month.startsWith(period)).entries()){
      m.lives=2;
      year.lives+=2;
      const lines=[];
      for(const k of [0,1]){
        const specialty=k===1;
        const [member,drug,cls,group,channel,type,tier,awp,ceiling,rate,fee]=specialty
          ? ["A00002","Enbrel 50mg","Inflammation","specialty","Specialty","Specialty","Specialty",500000,500000,4500,350]
          : ["A00001","Ozempic 1mg","GLP-1","glp1","Retail","Brand","Preferred brand",125000,i===11?100000:125000,2000,135];
        const ingredient=specialty ? (m.month==="2024-09"?430000:420000)
          : m.month==="2024-03"?107500:i===11?100000:102500;
        const credit=specialty?189000:m.month==="2024-06"?16500:i===11?20000:20500;
        const deductible=i===0?7500:0;
        const memberPaid=deductible+(specialty?12500:4200);
        const plan=ingredient+fee-memberPaid,admin=175,net=plan+admin-credit;
        const id="R"+(910001+history.length);
        const line=auditedRow([id,member,m.month+(specialty?"-16":"-01"),"Paid","",drug,cls,group,channel,
          "Preferred",specialty?4:3,28,ingredient,fee,memberPaid,plan,credit,credit,admin,net,i,"",type,
          specialty?"AUDSP":"AUDRX","AUD-"+period+"-"+k,tier,awp,ceiling,deductible,"Approved",rate],"audit");
        lines.push(line);
        history.push(line);
        const r=line.split(",");
        if(r[field.complianceStatus]!=="Matched") exceptions.push({id,month:m.month,drug,
          status:r[field.complianceStatus],ingredient,expectedIngredient:+r[field.expectedIngredient],
          credit,expectedRebate:+r[field.expectedRebate],variance:+r[field.pricingVariance]});
        costs[k]+=net;
        recordEvent(m,year,{sign:1,supply:28,name:drug,group,type,channel,network:"Preferred",
          ingredient,fee,memberPaid,plan,earned:credit,received:credit,admin,net});
        tapes[k].push((specialty?15:1)|(i===0?64:0),awp,ceiling,rate);
      }
      writeFileSync(dir+m.month+".csv",csv(lines));
      rows.push(...lines);
    }
    year.users=2;
    year.glpUsers=1;
    summarizeRoster(year,costs);
    const data=Uint32Array.from(tapes.flat());
    const expected=replay(data,baseline);
    assert.equal(expected.net,3548620);
    assert.equal(expected.balance,0);
    assert.equal(year.memberPaid,215400);
    assert.equal(year.net,expected.net+(index?19000:0));
    if(index)writeFileSync(dir+"replay.bin",data);
    writeFileSync(dir+period+".csv.gz",gzipSync(csv(rows)));
  }
  assert.deepEqual(exceptions.map(x=>[x.month,x.variance]),[["2024-03",5000],["2024-06",4000],["2024-09",10000]]);
  writeFileSync(dir+"history/0.csv",csv(history));
  function read(file){
    if(file==="members")return roster.slice(1);
    return parseFile(readFileSync(dir+file+".csv","utf8"),file,"audit");
  }
  return {months,years,exceptions,read};
}
