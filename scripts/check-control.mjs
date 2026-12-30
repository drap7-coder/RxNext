// End-to-end reconciliation of the small fictional employer, using the running demo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chromium } from "playwright";
import { field, parseFile } from "../src/lib/claims/synthetic.mjs";

const url = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("request", r => {
  if (new URL(r.url()).pathname.startsWith("/experience/")) errors.push("Requested Summit data");
});
const link = name => page.getByRole("link", {name, exact:true}).click();
const button = name => page.getByRole("button", {name, exact:true}).click();
const check = async (selector, pattern) => {
  const text = await page.locator(selector).innerText();
  assert.match(text, pattern);
  const content = await page.locator("main").evaluate(root => {
    const copy = root.cloneNode(true);
    copy.querySelectorAll("select, dialog").forEach(node => node.remove());
    return copy.textContent;
  });
  assert.doesNotMatch(content, /NaN|Infinity|Summit|522,512|85,000|undefined/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, selector);
};
async function download(name, gzip = false) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByText(name, {exact:true}).click()]);
  const data = readFileSync(await file.path());
  return (gzip ? gunzipSync(data) : data).toString();
}

try {
  await page.goto(url);
  await page.getByLabel("Client", {exact:true}).selectOption({label:"Test Employer · GLP-1 · 24 months"});
  await page.locator(".control-year").first().waitFor();
  await page.reload();
  await page.locator(".control-year").first().waitFor();
  await check(".s-hero", /24 paid brand GLP-1 claims.*\$24,000/);
  assert.equal(await page.locator(".control-months a").count(), 24);
  if (process.env.OUT) await page.screenshot({path:process.env.OUT + "/test-overview.png"});
  await button("What changed?");
  await check("#guided-result", /\$12,000/);
  await link("Analytics");
  await page.locator("#financials").waitFor();
  await check(".control-check", /24 of 24 months match/);
  await page.getByLabel("Show exact annual dollars").check();
  await check("#bridge", /\$12,000.00\s+→\s+\$12,000.00/);
  assert.equal(await page.locator("#annual-offers [data-offer]").count(),1);
  await check("#annual-offers", /\$1,200/);
  await check('[data-component="net"]', /\$1,000.00\s+\$1,000.00/);
  await button("Annual totals");
  await check('[data-component="net"]', /\$12,000.00\s+\$12,000.00/);
  if (process.env.OUT) await page.screenshot({path:process.env.OUT + "/test-financials.png"});
  await page.locator(".control-check summary").click();
  await button("2023-04 matches");
  await page.getByText("2023-04-01",{exact:true}).waitFor();
  await link("Drug mix");
  await check("#drugmix", /Non-specialty brand represents 100.0% of cost and 100.0% of fills/);
  await link("Utilization");
  await check("#utilization", /Retail 30 accounts for 100.0%/);
  await link("Clinical trends");
  await check("#clinical", /GLP-1.*\$12k/);
  await button("Inspect Ozempic 1mg 2024-12");
  await page.getByText(/Matching claims · 1 event/).waitFor();
  await check("#ledger", /Ozempic 1mg/);
  await link("Contract performance");
  await page.locator('[data-testid="model-results"]').waitFor();
  await check("#model", /\$12,000.00\s+\$12,000.00/);
  await page.getByText("Member benefit · calendar year", {exact:true}).click();
  await page.getByLabel("Preferred brand $", {exact:true}).fill("10");
  await button("Reprice claims");
  await check("#model", /Cost shift only/);
  await check("#model", /\$11,880.00/);
  await button("Restore contract");
  await link("Claims explorer");
  await button("Clear");
  const rows = [];
  for (let i=0; i<24; i++) {
    const month = new Date(Date.UTC(2023,i)).toISOString().slice(0,7);
    await page.getByLabel("Service month").selectOption(month);
    await page.getByText(month + "-01",{exact:true}).waitFor();
    await check("#ledger", /1 event · 1 net fill · \$1,000.00/);
    const response = await page.request.get(url + "/glp1-test/" + month + ".csv");
    assert.equal(response.status(), 200);
    const text = await response.text();
    const entry = parseFile(text,month,true);
    if (i === 0 || i === 23) assert.equal(await download("Filtered CSV · cents ↓"), text);
    assert.equal(entry.length,1);
    const fields = entry[0].split(",");
    for (const [key,value] of Object.entries({
      status:"Paid",type:"Brand",class:"GLP-1",group:"glp1",channel:"Retail",
      drug:"Ozempic 1mg", net:"100000", ingredient:"100000",plan:"100000",
      memberPaid:"0",fee:"0",admin:"0",earned:"0",received:"0",
    })) assert.equal(fields[field[key]], value, month + " " + key);
    rows.push(entry[0]);
  }
  console.log("All 24 monthly claims matched");
  await button("T00001 ↗");
  await page.getByText(/24 transactions · \$24,000.00 net/).waitFor();
  const history = parseFile(await download("Download member history · cents ↓"),undefined,true);
  assert.deepEqual(history,rows);
  await page.locator("#files summary").first().click();
  const roster = (await download("members.csv ↓")).trim().split("\n");
  assert.equal(roster.length,2);
  assert.match(roster[1],/^T00001,.*2023-01,2024-12$/);
  for (const [i,y] of [2023,2024].entries()) {
    const annual = parseFile(await download(y+".csv.gz ↓", true), undefined,true);
    assert.deepEqual(annual,rows.slice(i*12,(i+1)*12));
  }
  console.log("24 months, two annual archives, eligibility, history, contract replay and all six analytics tabs reconciled");
  await link("Opportunities");
  await page.locator(".claim-proof").waitFor();
  await check(".claim-proof",/\$1,200 potential annual savings/);
  await button("Inspect priced fills 2024-12");
  await page.locator(".proof-scroll tbody tr").first().waitFor();
  await check(".proof-scroll", /\$900.00/);
  const priced = (await download("Download priced claims ↓")).trim().split("\n").slice(1);
  assert.equal(priced.length,12);
  assert.ok(priced.every(line=>line.endsWith(",glp1,100000,90000,10000")));
  assert.equal(priced.reduce((s,line)=>s+Number(line.split(",").at(-1)),0),120000);
  await check(".decision-summary",/\$1,200/);
  await page.locator(".proof-scroll a").first().click();
  await page.locator("#ledger tbody tr").first().waitFor();
  await check("#ledger", /1 event · 1 net fill · \$1,000.00/);
  await link("Opportunities");
  await page.locator(".claim-proof").waitFor();
  await link("Action plan");
  await page.getByLabel("Decision notes").waitFor();
  await check(".funding-decision", /Validate a limited pilot/);
  await page.getByLabel("Decision notes").fill("One member, 24 paid fills");
  await link("Client brief");
  await page.locator(".client-paper").waitFor();
  await check(".client-paper", /One member, 24 paid fills/);
  await check(".client-paper", /24 synthetic transactions/);
  await page.setViewportSize({width:390,height:844});
  await page.goto(url + "/?client=glp1-test");
  await page.locator(".control-year").first().waitFor();
  await check(".s-hero", /\$24,000/);
  if (process.env.OUT) await page.screenshot({path:process.env.OUT + "/test-mobile.png"});
  await page.locator(".review-more summary").click();
  await link("Inspect 2023-01 claims");
  await page.getByText("2023-01-01",{exact:true}).waitFor();
  await check("#ledger", /1 net fill/);
  for (const [tab,id] of [["Financials","financials"],["Drug mix","drugmix"],["Utilization","utilization"],["Clinical trends","clinical"],["Contract performance","contract"]]) {
    await link(tab);
    await check("#"+id, /2024/);
  }
  await page.goto(url+"/intake");
  await page.getByText(/Test Employer.*DEMO BATCH/).waitFor();
  await page.getByLabel("Built-in claims file").selectOption("clean");
  await button("Run validation");
  await check(".intake-body",/1 event · \$1000.00 net/);
  assert.deepEqual(errors, []);
  await page.goto(url);
  await page.locator(".control-year").first().waitFor();
  await page.getByLabel("Client",{exact:true}).selectOption("0");
  await page.goto(url+"/reports");
  await page.getByText(/25,000 distinct members/).waitFor();
  assert.match(await page.locator(".analytics-head").innerText(),/522,512/);
  console.log("No Summit requests in the test flow. Desktop, mobile, intake, $1,200 annual savings, brief and return to Summit passed.");
} finally {
  await browser.close();
}
