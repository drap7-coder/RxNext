// Verify the browser against the synthetic monthly source, independent of UI aggregation.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
const url = process.env.BASE_URL || "http://127.0.0.1:3480";
const {months} = JSON.parse(readFileSync("src/lib/experience.json"));
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const count = n=>n.toLocaleString("en-US");
const usd = n=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
const sums = new Map();
const roster=readFileSync("public/experience/members.csv","utf8").trimEnd().split("\n").slice(1).map(s=>s.split(","));
const pct=n=>n.toFixed(1)+"%";
function expected(x) {
  return [usd(x.net/x.lives/100),"$"+Number((x.net/1e8).toFixed(2))+"M",pct(x.spec/x.net*100),
    pct(x.glp1/x.net*100),usd(x.member/x.lives/100),pct(x.users/x.eligible*100),
    pct(100*x.generic/x.traditional),pct(100*x.top1/x.net)];
}
function source(start,end) {
  const key = start+"-"+end;
  if (!sums.has(key)) {
    let net=0,fills=0,lives=0,spec=0,glp1=0,member=0,generic=0,genericNet=0,brandNet=0,traditional=0;
    const costs=new Map(roster.filter(r=>r[5]<=months[end].month && r[6]>=months[start].month).map(r=>[r[0],0]));
    const members=new Map();
    for(const m of months.slice(start,end+1)) {
      lives+=roster.filter(r=>r[5]<=m.month && r[6]>=m.month).length;
      const file=gunzipSync(readFileSync("public/experience/"+m.month+".csv.gz")).toString();
      for(const line of file.trimEnd().split("\n").slice(1)) {
        const row=line.split(",");
        const signed = {Paid:1,Reversal:-1,Rejected:0}[row[3]];
        members.set(row[1],(members.get(row[1])??0)+signed);
        costs.set(row[1],costs.get(row[1]) + +row[19]);
        if(row[22]==="Specialty") spec+=+row[19];
        else traditional+=signed;
        if(row[7]==="glp1") glp1+=+row[19];
        if(row[22]==="Generic") {generic+=signed;genericNet+=+row[19];}
        if(row[22]==="Brand") brandNet+=+row[19];
        member+=+row[14];
        fills+=signed;
        net+=+row[19];
      }
    }
    const top1=[...costs.values()].sort((a,b)=>b-a).slice(0,Math.ceil(costs.size/100)).reduce((n,v)=>n+v,0);
    sums.set(key,{net,fills,lives,spec,glp1,member,generic,genericNet,brandNet,traditional,eligible:costs.size,top1,users:[...members.values()].filter(n=>n>0).length});
  }
  return sums.get(key);
}
async function test(width,height) {
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];
  page.setDefaultTimeout(13000);
  page.on("pageerror", e=>errors.push(e.message));
  const by=(role,name)=>page.getByRole(role,{name,exact:true});
  const mode=name=>by("button",name).click();
  const tab=name=>by("link",name).click();
  const date=(label,i)=>by("combobox",label).selectOption(String(i));
  const caption=async wanted=>{
    await page.locator(".rx-comparison").filter({hasText:wanted}).waitFor();
    assert.equal(await page.locator(".rx-comparison").innerText(),wanted);
    await fit();
  };
  const fit=async()=>{
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,await page.url());
    assert.doesNotMatch(await page.locator("body").innerText(),/NaN|undefined|Infinity/);
    assert.deepEqual(errors,[]);
  };
  const cards=page.locator(".metric-grid button");
  const dialog=page.getByRole("dialog");
  const score=async(start,end)=>{
    const actual=source(start,end), current=expected(actual);
    const prior=expected(source(Math.max(start-12,0),start<12?11:end-12));
    assert.equal(await cards.count(),8);
    const amounts=await page.locator(".metric-grid button:first-child .metric-base b,.metric-grid button:not(:first-child) strong").allTextContents();
    assert.deepEqual(amounts,current);
    assert.deepEqual(await page.locator(".metric-base>span").allTextContents(),prior.map(n=>"vs "+n));
    assert.ok((await cards.nth(1).getAttribute("title")).endsWith(usd(actual.net/100)));
    assert.match(await page.locator(".metric-context").innerText(),/23,000/);
  };
  async function drillAll(isControl=false) {
    const current=isControl?["$1,000.00","$6,000","0.0%","100.0%","$0.00","100.0%","0.0%","100.0%"]:expected(source(12,23));
    const prior=isControl?current:expected(source(0,11));
    for (let i=0;i<8;i++) {
      const card=cards.nth(i);
      if(!isControl) {
        const direction=[2,6,7].includes(i)?"negative":"positive";
        const change=card.locator(".metric-change");
        assert.match(await change.getAttribute("class"),new RegExp(direction));
        const magnitude=["5.6%","5.6%","6.5%","21.6%","3.9%","0.9%","0.6%","7.0%"][i];
        assert.equal((await change.innerText()).replace(/\s/g,""),direction==="negative"?"↓("+magnitude+")":"↑"+magnitude);
      }
      await card.click();
      await dialog.waitFor();
      assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
      assert.deepEqual((await dialog.locator(".metric-numbers strong").allTextContents()).slice(0,2),[current[i],prior[i]]);
      assert.ok(await dialog.locator(".metric-row").count()>=1);
      assert.ok((await dialog.locator(".metric-insight").innerText()).length>20);
      assert.match(await dialog.locator(".metric-action a.s-primary").getAttribute("href"),/^\/reports/);
      if(i===3) {
        assert.match(await dialog.locator(".metric-model").innerText(),/Full year 2024/);
        if (!isControl) assert.match(await dialog.locator(".metric-aside").innerText(),/1.9%/);
      }
      await dialog.locator(".metric-monthly summary").click();
      assert.equal(await dialog.locator(".metric-pair").count(),isControl?6:12);
      await fit();
      if(i%2) await page.keyboard.press("Escape");
      else await mode("Close metric details");
      await dialog.waitFor({state:"hidden"});
    }
  }
  const shot=async name=>{if(process.env.OUT) await page.screenshot({path:process.env.OUT+"/rx-"+name+"-"+width+".png"})};
  await page.goto(url,{waitUntil:"networkidle"});
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await score(12,23);
  assert.ok(await page.locator(".metric-grid").evaluate(el=>el.getBoundingClientRect().bottom<innerHeight));
  assert.equal(await page.locator(".trend-panel").isVisible(),false);
  await shot("dashboard");
  await drillAll();
  const offer=id=>page.locator('#annual-offers [data-offer="'+id+'"]');
  assert.equal(await page.locator("#annual-offers [data-offer]").count(),7);
  await offer("network").click();
  await page.locator(".price-link").filter({hasText:"Preferred pharmacy routing"}).waitFor();
  await page.locator('[data-spend="Brand"]').click();
  await page.locator(".s-hero button").filter({hasText:"Member contribution"}).click();
  await tab("Explore analytics →");
  await page.locator('[data-spend="Brand"][aria-pressed="true"]').waitFor();
  await page.locator('[data-effect="3"][aria-pressed="true"]').waitFor();
  await page.getByLabel("Show exact annual dollars").check();
  const [before,after]=[source(0,11),source(12,23)];
  for(const [type,key] of [["Generic","genericNet"],["Brand","brandNet"],["Specialty","spec"]]) {
    const row=page.locator('[data-spend="'+type+'"]');
    const text=await row.innerText();
    assert.ok(text.includes(usd(after[key]/100)) && text.includes(usd(before[key]/100)));
    assert.ok(text.includes(pct(after[key]/after.net*100)));
  }
  assert.equal(await page.locator(".pr-summary strong").textContent(),usd(before.brandNet/100)+" → "+usd(after.brandNet/100));
  assert.equal(await page.locator(".pr-effects button").count(),4);
  const units=page.getByRole("group",{name:"Trend reporting unit"});
  await units.getByRole("button",{name:"PMPM"}).click();
  assert.ok((await page.locator(".pr-total").innerText()).includes(usd((after.brandNet-before.brandNet)/after.lives/100)));
  await fit();
  for(const effect of ["Utilization","Drug mix","Member contribution","Unit cost"]) {
    await page.locator(".pr-effects button").filter({hasText:effect}).click();
    assert.equal(await page.locator(".pr-explain h3").innerText(),effect);
    await page.locator(".pr-explain a").first().waitFor();
  }
  const product=page.locator(".pr-explain a").first();
  const name=new URL(await product.getAttribute("href"),url).searchParams.get("value");
  await product.click();
  await page.waitForURL(/facet=drug.*ledger/);
  await page.locator("#ledger tbody tr").first().getByText(name,{exact:true}).waitFor();
  await tab("Financials");
  await page.locator('[data-spend="Brand"][aria-pressed="true"]').waitFor();
  await mode("All drugs");
  await offer("biosimilar").click();
  await page.waitForURL(/solutions.*opp=biosimilar/);
  await page.getByRole("heading",{name:"Biosimilar conversion",exact:true}).first().waitFor();
  await tab("Overview");
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await offer("glp1").click();
  await fit();
  await page.locator(".metric-context button").click();
  await dialog.locator(".metric-model").click();
  await page.waitForURL(/solutions.*opp=glp1/);
  await page.getByRole("heading",{name:"GLP-1 pricing",exact:true}).first().waitFor();
  await tab("Overview");
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await cards.nth(6).click();
  await dialog.locator(".metric-monthly summary").click();
  await dialog.locator(".metric-pair a").last().click();
  await page.waitForURL(/month=2024-12.*value=Generic.*ledger/);
  await page.locator("#ledger tbody tr").first().waitFor();
  await page.getByText(/Remove type filter · Generic/).waitFor();
  await tab("Overview");
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await mode("Rolling 12");
  assert.equal(await page.locator(".rx-plot button").count(),13);
  await date("Through",5);
  await caption("Jul 2023–Jun 2024 vs Jan–Dec 2023");
  await score(6,17);
  assert.match(await page.locator(".rx-overlap").innerText(),/share 6 months/);
  await date("Rolling metric",7);
  await page.locator(".rx-plot button").nth(3).click();
  await caption("Apr 2023–Mar 2024 vs Jan–Dec 2023");
  await score(3,14);
  assert.ok((await page.locator(".rx-roll b").first().innerText()).includes(expected(source(3,14))[7]));
  await shot("roll");
  await page.locator(".review-more summary").click();
  await page.locator(".driver-months button").first().click();
  assert.match(await page.locator(".month-story").innerText(), /Apr 2023[\s\S]*Apr 2023/);
  await mode("YTD");
  await date("Through",5);
  await caption("Jan–Jun 2024 vs Jan–Jun 2023");
  await score(12,17);
  await cards.first().click();
  await dialog.locator(".metric-action a.s-primary").click();
  await caption("Jan–Jun 2024 vs Jan–Jun 2023");
  await page.getByLabel("Show exact period dollars").check();
  await mode("Period totals");
  const line = page.locator('[data-component="net"] td');
  assert.equal(await line.nth(0).innerText(),usd(source(0,5).net/100));
  assert.equal(await line.nth(1).innerText(),usd(source(12,17).net/100));
  await page.locator("#therapy > summary").click();
  await page.locator(".pulse-detail summary").click();
  assert.equal(await page.locator(".pulse-months button").count(),12);
  await page.locator(".pulse-months button").last().click();
  await page.waitForURL(/month=2024-06.*ledger/);
  await page.locator("#ledger tbody tr").first().waitFor();
  await tab("Drug mix");
  await page.locator("#drugmix").filter({hasText:"Jan–Jun 2024"}).waitFor();
  await fit();
  await tab("Utilization");
  await page.locator("#utilization").filter({hasText:count(source(12,17).users)}).waitFor();
  await fit();
  await tab("Clinical trends");
  await mode("Custom");
  await date("From",3);
  await date("Through",5);
  await caption("Apr–Jun 2024 vs Apr–Jun 2023");
  await page.locator("#clinical").filter({hasText:"Apr–Jun 2024"}).waitFor();
  await shot("clinical");
  await tab("Contract performance");
  await page.locator('[data-testid="model-results"]').waitFor();
  assert.match(await page.locator(".rx-scope").innerText(),/Jan–Dec 2024/);
  await tab("Overview");
  await caption("Apr–Jun 2024 vs Apr–Jun 2023");
  await score(15,17);
  await date("From",5);
  await caption("Jun 2024 vs Jun 2023");
  await score(17,17);
  await page.locator(".review-more summary").click();
  assert.equal(await page.locator(".trend-month").count(),1);
  await fit();
  await page.locator(".month-story a").click();
  await page.waitForURL(/month=2024-06.*ledger/);
  await page.locator("#ledger tbody tr").first().waitFor();
  await tab("Overview");
  await caption("Jun 2024 vs Jun 2023");
  await by("combobox","Client").selectOption({label:"Test Employer · GLP-1 · 24 months"});
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await mode("YTD");
  await date("Through",5);
  await caption("Jan–Jun 2024 vs Jan–Jun 2023");
  await drillAll(true);
  assert.match(await page.locator(".price-link").innerText(),/\$1,200/);
  await mode("Custom");
  await date("From",3);
  await date("Through",5);
  await caption("Apr–Jun 2024 vs Apr–Jun 2023");
  assert.equal(await page.locator(".control-months a").count(),6);
  await tab("Analytics");
  await caption("Apr–Jun 2024 vs Apr–Jun 2023");
  await mode("Period totals");
  assert.equal(await line.nth(1).innerText(),"$3,000");
  await mode("Current vs prior 12");
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await fit();
  await page.close();
  console.log(width+" px · spend vs claims, trend drivers, product drilldown, modeled offers, eight dashboard comparisons and drilldowns, annual, rolling, YTD, custom, monthly claims, analytics, employer isolation and annual pricing passed");
}
try {
  for(const view of [[1360,850],[390,844]]) await test(...view);
} finally {await browser.close()}
