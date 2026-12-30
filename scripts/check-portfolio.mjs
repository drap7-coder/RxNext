// Run against a running synthetic build in a fresh browser context.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined});
const errors = [];
async function review(width) {
  const page=await browser.newPage({viewport:{width,height:width===390?844:960}});
  page.setDefaultTimeout(14000);
  page.on("pageerror",error=>errors.push(error.message));
  const byName=(role,name)=>page.getByRole(role,{name,exact:true});
  const link=name=>byName("link",name).click();
  const click=name=>byName("button",name).click();
  const include=name=>byName("checkbox","Include "+name).check();
  async function check(selector,...values) {
    const area=page.locator(selector);
    await area.filter({hasText:values[0]}).waitFor();
    const text=await area.innerText();
    for(const value of values) assert.ok(text.includes(value),value+" missing from "+selector);
    assert.doesNotMatch(text,/undefined|NaN|Infinity/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),selector+" page overflow");
  }
  async function capture(name) {
    if(!process.env.OUT) return;
    await page.screenshot({path:process.env.OUT+"/portfolio-"+width+"-"+name+".png",animations:"disabled"});
  }
  await page.goto(base+"/?client=summit");
  await page.locator(".price-link").waitFor();
  await link("Opportunities");
  await check(".pf-summary","$590K","$1.45M","345 distinct members","2,936 fills","$170K");
  await capture("builder");
  await page.locator(".pf-exact summary").click();
  await check(".pf-exact","$590,147.89","$1,447,900.75");
  await page.locator(".pf-exact summary").click();
  await click("Select all");
  await check(".pf-summary","$938K","17,670 distinct members","239,054 fills","$2.79M");
  await click("Clear");
  await page.reload();
  await check(".pf-summary","$0");
  assert.equal(await page.locator(".pf-row input:checked").count(),0);
  await link("View client brief →");
  await check(".pf-empty","No opportunities selected");
  await link("Choose opportunities →");
  await include("GLP-1 pricing");
  await include("PBM administration fee");
  await check(".pf-summary","16,771 distinct members","203,301 fills","$172K");
  await click("Clear");
  await include("Preferred pharmacy routing");
  await check(".pf-summary","($8,240)");
  await click("Two largest");
  await link("Build action plan →");
  await check(".pf-summary","$590K");
  assert.equal(await page.locator(".pf-task").count(),2);
  const task=page.locator(".pf-task").filter({hasText:"Biosimilar conversion"});
  await task.getByLabel("Owner").fill("Portfolio lead");
  await task.getByLabel("Review date").fill("2027-01-31");
  await task.getByLabel("Stage").selectOption("2");
  await capture("plan");
  await task.locator("summary").click();
  await task.getByLabel("Decision notes").fill("Confirm the fictional quote");
  await task.locator('input[type=range]').last().fill("0");
  await check(".pf-summary","$106K");
  await task.locator('input[type=range]').last().fill("75");
  await check(".pf-summary","$590K");
  await link("Client brief");
  await page.reload();
  await check(".pf-brief","$590K","$1.45M","$760K","$170K","Portfolio lead","Pilot","2027-01-31","Confirm the fictional quote");
  assert.equal(await page.locator(".pf-brief-item").count(),2);
  assert.doesNotMatch(await page.locator(".pf-brief").innerText(),/GLP-1 pricing|Preferred pharmacy/);
  await capture("brief");
  if(width>500 && process.env.OUT) await page.pdf({path:process.env.OUT+"/portfolio-brief.pdf",format:"Letter",printBackground:true,margin:{top:"0.45in",bottom:"0.45in",left:"0.45in",right:"0.45in"}});
  await link("Edit selection");
  await byName("checkbox","Include Biosimilar conversion").uncheck();
  await link("View client brief →");
  await check(".pf-brief","$191K","264 distinct members");
  assert.doesNotMatch(await page.locator(".pf-brief").innerText(),/Portfolio lead|Confirm the fictional quote/);
  await page.goto(base+"/solutions?client=glp1-test");
  await check(".pf-summary","$1,200","12 fills","1 distinct member");
  await link("Build action plan →");
  await check(".pf-task","GLP-1 pricing");
  await page.goto(base+"/solutions?client=summit");
  await check(".pf-summary","$191K","264 distinct members");
  await click("Two largest");
  await link("View client brief →");
  await check(".pf-brief","$590K","Portfolio lead");
  await click("▷ Present");
  await check(".br-deck","Slide 1 / 8","EXECUTIVE SUMMARY");
  for(let i=0;i<7;i++) await click("Next →");
  await check(".br-deck","Slide 8 / 8","Portfolio lead");
  await click("Open client brief");
  await check(".pf-brief","$590K");
  await page.close();
  console.log(width,"px · totals, member overlap, cases, brief, loss, empty state, persistence and plan isolation passed");
}
try {
  for (const width of [1440,390]) await review(width);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
