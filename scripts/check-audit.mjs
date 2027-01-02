// Verify all published AT-24 invoices against literal expected amounts, then
// trace the three exceptions through the same workflow as the other plans.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {gunzipSync} from "node:zlib";
import {readFileSync} from "node:fs";
import {parseFile,field as f} from "../src/lib/claims/synthetic.mjs";
const base=process.env.BASE_URL||"http://127.0.0.1:3480";
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});

async function verify(width,height){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[],foreign=[];
  page.setDefaultTimeout(14000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(/\/(experience|glp1-test)\//.test(r.url()))foreign.push(r.url())});
  const by=(role,name)=>page.getByRole(role,{name,exact:true});
  const button=name=>by("button",name).click();
  const link=name=>by("link",name).click();
  const check=async(selector,...values)=>{
    const item=page.locator(selector);
    await item.filter({hasText:values[0]}).first().waitFor();
    const body=await item.first().innerText();
    for(const value of values)assert.ok(body.includes(value),selector+" missing "+value);
    assert.doesNotMatch(await page.locator("body").innerText(),/NaN|Infinity|undefined/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),selector+" overflow");
    assert.deepEqual(errors,[]);
  };
  const download=async(locator,compressed=false)=>{
    const [file]=await Promise.all([page.waitForEvent("download"),locator.click()]);
    const data=readFileSync(await file.path());
    return (compressed?gunzipSync(data):data).toString();
  };
  await page.goto(base,{waitUntil:"networkidle"});
  await by("combobox","Client").selectOption({label:"Test Employer · PBM audit · 24 months"});
  await check(".pa-banner","$190.00","3 of 24","$35,486.20");
  await button("YTD");
  await by("combobox","Through").selectOption("5");
  await check(".pa-banner","$90.00","2 of 12");
  await button("Current vs prior 12");
  await link("Review 2024 exceptions →");
  await check(".pa-summary","$190.00","$35,676.20","$35,486.20","$40.00","3 of 24");
  await page.locator('[data-testid="model-results"]').waitFor();
  await check("#model","$35,486.20","$35,676.20");
  if(process.env.OUT)await page.locator(".pa-summary").screenshot({path:process.env.OUT+"/audit-"+width+".png"});
  await page.getByLabel("Brand %",{exact:true}).fill("20");
  await button("Reprice claims");
  await check("#model","Scenario saved");
  await button("Restore contract");
  await check("#model","Contract restored");
  for(const [month,amount,billed,expected] of [["03","$50.00","$1,075.00","$1,025.00"],["06","$40.00","$165.00","$205.00"],["09","$100.00","$4,300.00","$4,200.00"]]){
    await page.locator(".pa-summary button").filter({hasText:"2024-"+month}).click();
    await check(".pa-claim",amount+" plan variance",billed,expected,"Member paid","Coinsurance");
    if(process.env.OUT&&month==="03")await page.locator(".pa-claim").screenshot({path:process.env.OUT+"/audit-claim-"+width+".png"});
    const filtered=await download(by("button","Filtered CSV · cents ↓"));
    const claims=parseFile(filtered,"2024-"+month,"audit");
    assert.equal(claims.length,1);
    assert.equal(+claims[0].split(",")[f.pricingVariance],Number(amount.slice(1))*100);
    await link("Contract performance");
  }
  await page.goto(base+"/reports?client=audit-test&month=2024-01#ledger",{waitUntil:"networkidle"});
  const rows=page.locator("#ledger tbody tr");
  await rows.first().locator("button").nth(1).click();
  await check(".pa-claim","$75.00","$42.00","$117.00","18%");
  assert.equal(parseFile(await download(by("button","Download member history · cents ↓")),undefined,"audit").length,24);
  await rows.nth(1).locator("button").first().click();
  await check(".pa-claim","$125.00","$200.00","16%");
  await page.getByText("Downloads & methodology",{exact:true}).click();
  const monthly=await download(page.locator("#files button").filter({hasText:"2024-01.csv"}));
  assert.equal(parseFile(monthly,"2024-01","audit").length,2);
  if(width>600){
    for(const year of ["2023","2024"]){
      const archive=await download(page.locator("#files a").filter({hasText:year+".csv.gz"}),true);
      const annual=parseFile(archive,undefined,"audit");
      assert.equal(annual.length,24);
      const parsed=annual.map(s=>s.split(","));
      const sum=k=>parsed.reduce((s,r)=>s+Number(r[f[k]]),0);
      assert.deepEqual(["deductible","copay","coinsurance","memberPaid"].map(sum),[15000,50400,150000,215400]);
      assert.equal(sum("net")-sum("pricingVariance"),3548620);
      assert.equal(sum("expectedRebate"),2513500);
      assert.equal(sum("received"),year==="2024"?2509500:2513500);
      assert.equal(sum("pricingVariance"),year==="2024"?19000:0);
      for(let i=0;i<12;i++){
        const month=year+"-"+String(i+1).padStart(2,"0");
        const response=await page.request.get(base+"/audit-test/"+month+".csv");
        assert.ok(response.ok());
        assert.deepEqual(parseFile(await response.text(),month,"audit"),annual.slice(i*2,i*2+2));
      }
    }
  }
  for(const tab of ["Drug mix","Utilization","Clinical trends","Financials"]){
    await link(tab);
    await check(".analytics-head","2 distinct members","48 transactions");
  }
  await page.getByLabel("Show exact annual dollars").check();
  await button("Annual totals");
  for(const [key,amount] of [["deductible","$150.00"],["copay","$504.00"],["coinsurance","$1,500.00"]]){
    await check('[data-component="'+key+'"]',amount);
  }
  await link("Opportunities");
  await check(".pf-summary","21 fills","2 distinct members");
  await page.goto(base+"/solutions?client=audit-test&opp=glp1",{waitUntil:"networkidle"});
  const priced=await download(by("button","Download priced claims ↓"));
  assert.equal(priced.trimEnd().split("\n").length,11);
  assert.doesNotMatch(priced,/R910029|R910035/);
  await page.goto(base+"/solutions?client=audit-test",{waitUntil:"networkidle"});
  await link("Client brief");
  await check(".br-brief","$190 in excess plan cost","$35,486.20");
  await button("▷ Present");
  await by("combobox","Jump to slide").selectOption("5");
  await check(".br-panel","$190","$150","$40","$35,486.20");
  await button("Exit ×");
  assert.deepEqual(foreign,[]);
  await by("combobox","Client").selectOption("0");
  await check(".metric-grid","$28.03M");
  assert.equal(await page.locator(".pa-banner").count(),0);
  await page.close();
  console.log(width+" px · AT-24 amounts, exception links, employee payments, model, downloads, portfolio, reviews and isolation passed");
}
try{for(const viewport of [[1360,880],[390,844]])await verify(...viewport)}finally{await browser.close()}
