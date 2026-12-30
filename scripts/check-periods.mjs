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
function source(start,end) {
  const key = start+"-"+end;
  if (!sums.has(key)) {
    let net=0, fills=0, lives=0;
    const members=new Map();
    for(const m of months.slice(start,end+1)) {
      lives+=m.lives;
      const file=gunzipSync(readFileSync("public/experience/"+m.month+".csv.gz")).toString();
      for(const line of file.trimEnd().split("\n").slice(1)) {
        const row=line.split(",");
        const signed = {Paid:1,Reversal:-1,Rejected:0}[row[3]];
        members.set(row[1],(members.get(row[1])??0)+signed);
        fills+=signed;
        net+=+row[19];
      }
    }
    sums.set(key,{net,fills,lives,users:[...members.values()].filter(n=>n>0).length});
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
  const score=async(start,end)=>{
    const {net,lives,fills,users}=source(start,end);
    const figures=page.locator(".rx-main strong");
    assert.deepEqual(await figures.allTextContents(),["$"+Number((net/1e8).toFixed(2))+"M",usd(net/lives/100),count(fills),count(users)]);
    assert.ok((await page.locator(".rx-main a").first().getAttribute("title")).endsWith(usd(net/100)));
    assert.deepEqual(await page.locator(".rx-sub b").allTextContents().then(a=>a.slice(0,2)),["23,000",usd(net/100/fills)]);
  };
  const shot=async name=>{if(process.env.OUT) await page.screenshot({path:process.env.OUT+"/rx-"+name+"-"+width+".png"})};
  await page.goto(url,{waitUntil:"networkidle"});
  await caption("Jan–Dec 2024 vs Jan–Dec 2023");
  await score(12,23);
  assert.ok(await page.locator(".rx-main").evaluate(el=>el.getBoundingClientRect().bottom<innerHeight));
  assert.equal(await page.locator(".trend-panel").isVisible(),false);
  await shot("dashboard");
  await mode("Rolling 12");
  assert.equal(await page.locator(".rx-plot button").count(),13);
  await date("Through",5);
  await caption("Jul 2023–Jun 2024 vs Jan–Dec 2023");
  await score(6,17);
  assert.match(await page.locator(".rx-overlap").innerText(),/share 6 months/);
  await date("Rolling metric",2);
  await page.locator(".rx-plot button").nth(3).click();
  await caption("Apr 2023–Mar 2024 vs Jan–Dec 2023");
  await score(3,14);
  assert.ok((await page.locator(".rx-roll b").first().innerText()).includes(count(source(3,14).fills)));
  await shot("roll");
  await page.locator(".review-more summary").click();
  await page.locator(".driver-months button").first().click();
  assert.match(await page.locator(".month-story").innerText(), /Apr 2023[\s\S]*Apr 2023/);
  await mode("YTD");
  await date("Through",5);
  await caption("Jan–Jun 2024 vs Jan–Jun 2023");
  await score(12,17);
  await page.locator(".rx-main a").first().click();
  await caption("Jan–Jun 2024 vs Jan–Jun 2023");
  await page.getByLabel("Show exact period dollars").check();
  await mode("Period totals");
  const line = page.locator('[data-component="net"] td');
  assert.equal(await line.nth(0).innerText(),usd(source(0,5).net/100));
  assert.equal(await line.nth(1).innerText(),usd(source(12,17).net/100));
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
  assert.deepEqual(await page.locator(".rx-main strong").allTextContents(),["$6,000","$1,000.00","6","1"]);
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
  console.log(width+" px · dashboard, annual, rolling, YTD, custom, monthly claims, analytics, employer isolation and annual pricing passed");
}
try {
  for(const view of [[1360,850],[390,844]]) await test(...view);
} finally {await browser.close()}
