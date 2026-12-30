import { gunzipSync } from "node:zlib";
import { bucket, header } from "../src/lib/claims/synthetic.mjs";
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.OUT || "/tmp/rxnext-review";
mkdirSync(OUT, { recursive: true });

const results = [];
const {years:[prior,current]}=JSON.parse(readFileSync(new URL("../src/lib/experience.json",import.meta.url),"utf8"));
const savings = rate => "$"+Math.round(current.fills*rate/1000)+"k";

async function shot(page, name) {
  const path = `${OUT}/review-${name}.png`;
  await page.screenshot({ path, fullPage: true });
  results.push(`screenshot:${path}`);
}

async function runViewport(browser, label, size) {
  const page = await browser.newPage({ viewport: size });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const log = (msg) => results.push(`[${label}] ${msg}`);

  async function checkTone(locator, tone, arrow) {
    const { text, color, expected, name } = await locator.evaluate((el, tone) => {
      const style = getComputedStyle(el);
      const dark = el.closest(".s-hero,.s-show,.cost-story,.viz,.review-chart.night,.report-highlights>div:first-child");
      const rgb = (dark ? {negative:"#ffafb8", positive:"#77f0bf", neutral:"#e0eaff"}
        : {negative:"#b4233c", positive:"#04734d", neutral:"#475569"})[tone];
      const expected = /^#[a-f0-9]{6}$/i.test(rgb)
        ? "rgb(" + rgb.slice(1).match(/../g).map(v => parseInt(v, 16)).join(", ") + ")" : null;
      return { text: el.textContent, color: el.tagName === "tspan" ? style.fill : style.color,
        expected, name: el.getAttribute("aria-label") };
    }, tone);
    if (color !== expected) throw Error(text+" expected "+tone+" got "+color+" vs "+expected);
    if (arrow && (!text.startsWith(arrow) || /[+−-]/.test(text) ||
      (arrow === "↓") !== /^↓\s*\([^()]+\)$/.test(text) ||
      !name?.startsWith(arrow==="↑" ? "Increase" : "Decrease"))) throw Error("Unclear direction "+text+" / "+name);
  }

  async function checkActuals(selector) {
    const numbers = page.locator(selector);
    if (!await numbers.count() || !await numbers.evaluateAll(els => els.every(el =>
      getComputedStyle(el).color === "rgb(0, 0, 0)" && !/[↑↓]/.test(el.textContent))))
      throw Error("Monthly actuals must be black and separate from changes in " + selector);
  }

  async function download(control, filename) {
    const [file] = await Promise.all([page.waitForEvent("download"), control.click()]);
    if (file.suggestedFilename() !== filename) throw Error("Unexpected filename for " + filename);
    return readFileSync(await file.path());
  }

  async function checkView(name) {
    const nav = page.getByRole("navigation", {name:"Client review"});
    if (await nav.getByRole("link").count() !== 5) throw Error("Expected five review links");
    await nav.locator('[aria-current="page"][aria-label="' + name + '"]').waitFor();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      throw Error(name + " page overflow");
    await page.screenshot({animations:"disabled",path: OUT + "/" + label + "-" + name + ".png"});
  }
  await page.goto(BASE, {waitUntil:"networkidle"});
  await checkView("Overview");
  await page.locator(".price-link").filter({hasText:"$420K"}).waitFor();
  await page.getByText("Review assumptions →").click();
  const panel = page.locator("[data-decision]");
  await panel.filter({hasText:"28%"}).waitFor();
  if (await panel.evaluate(el=>getComputedStyle(el).display)!=="grid") throw Error("Missing decision layout");
  const grid=page.locator(".scenario-grid");
  await grid.getByRole("button",{name:/25% adoption, 50% of quoted savings/}).click();
  await checkTone(grid.locator("strong"),"negative");
  await panel.filter({hasText:"limited pilot"}).waitFor();
  await grid.getByText("Apply to action plan").click();
  await panel.filter({hasText:"Renegotiate"}).waitFor();
  await grid.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await grid.screenshot({path:OUT+"/"+label+"-stress.png",animations:"disabled"});
  await grid.getByRole("button",{name:/75% adoption, 100% of quoted savings/}).click();
  await grid.getByText("Apply to action plan").click();
  await page.getByLabel("Selected opportunity").selectOption("biosimilar");
  await page.locator(".price-link").filter({hasText:"$922K"}).waitFor();
  await page.getByLabel("Selected opportunity").selectOption("other");
  await page.getByRole("link",{name:"Analytics",exact:true}).click();
  async function openTherapy(){
    const section=page.locator("#therapy");
    if(!await section.evaluate(el=>el.open)) await section.locator(":scope > summary").click();
  }
  await openTherapy();
  const why = page.getByRole("region",{name:"Cost attribution"});
  await why.filter({hasText:"$610K"}).waitFor();
  await page.getByLabel("Show exact annual dollars").check();
  await why.filter({hasText:"609,752.90"}).waitFor();
  await why.getByRole("button",{name:"PMPM"}).click();
  await why.locator(".attribution-total").filter({hasText:"$2.21"}).waitFor();
  await why.getByRole("button",{name:"Annual",exact:true}).click();
  await why.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
  await why.screenshot({path:OUT+"/"+label+"-attribution.png",animations:"disabled"});
  await why.getByRole("button",{name:/Vraylar/}).click();
  await page.locator("#ledger tbody tr").first().getByText("Vraylar 1.5mg").waitFor();
  await page.getByRole("link",{name:"Compare options",exact:true}).click();
  await page.getByRole("heading",{name:"Brand price review"}).waitFor();
  await page.getByRole("button",{name:/Economics/}).click();
  await page.locator(".assumptions input[type=number]").last().fill("15000");
  await page.getByRole("button",{name:"Save to action plan"}).click();
  await page.getByLabel("Decision notes").waitFor();
  await page.getByRole("link",{name:"Opportunities",exact:true}).click();
  await page.getByRole("button",{name:/Economics/}).click();
  if(await page.locator(".assumptions input[type=number]").last().inputValue()!=="15000")
    throw Error("Implementation cost changed after saving");
  await page.getByRole("link",{name:"Client brief",exact:true}).click();
  await page.locator(".paper-top").filter({hasText:"Brand price review"}).waitFor();
  await page.getByLabel("Selected opportunity").selectOption("glp1");
  await page.locator(".client-paper").screenshot({path:OUT+"/"+label+"-default-brief.png", animations:"disabled"});
  if (label==="desktop") await page.pdf({path:OUT+"/client-brief.pdf",format:"Letter",printBackground:true,
    margin:{left:"0.4in",right:"0.4in",top:"0.4in",bottom:"0.4in"}});
  log("Decision thresholds, sensitivity, claim pricing, product attribution and saved cost split passed");
  await page.goto(BASE, {waitUntil:"networkidle"});
  await page.locator(".review-more summary").click();
  await checkActuals(".month-story h2, .month-story p b");
  await checkTone(page.locator(".s-hero h2 .metric-change"), "positive", "↑");
  await checkTone(page.locator(".s-hero button").filter({hasText:"Member contribution"}).locator("b .metric-change"), "negative", "↓");
  await page.getByRole("button",{name:"Ring",exact:true}).click();
  await checkTone(page.locator(".s-hero tspan"), "positive", "↑");
  await page.getByRole("button",{name:"Flow",exact:true}).click();
  await page.locator(".trend-switch button").last().click();
  await checkActuals(".trend-summary span b");
  await checkTone(page.locator(".trend-summary strong"), "positive", "↑");
  await page.locator(".driver-months button").first().click();
  await page.locator(".month-story a").click();
  await page.waitForURL(/month=2024-01.*#ledger/);
  await page.locator("#ledger tbody tr").first().waitFor();
  await page.getByRole("link",{name:"Overview",exact:true}).click();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Selected opportunity").selectOption("specialty");
  await page.getByText("Explore analytics →").click();
  await openTherapy();
  await page.getByRole("heading",{name:"Specialty excluding adalimumab"}).first().waitFor();
  await checkView("Analytics");
  const heading=await page.locator(".analytics-head").innerText();
  for(const text of ["25,000 distinct members","23,000 active each month",(prior.events+current.events).toLocaleString("en-US")+" transactions"])
    if(!heading.includes(text))throw Error("Population mismatch "+text);
  await page.getByText("Compare opportunities →").click();
  await page.waitForURL(/opp=specialty/);
  await page.getByRole("link",{name:"Overview",exact:true}).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Selected opportunity"]')?.value === "specialty");
  await page.getByLabel("Selected opportunity").selectOption("glp1");
  await page.getByRole("link",{name:"Analytics",exact:true}).click();
  await page.getByRole("heading", { name: "Analytics" }).waitFor();
  await openTherapy();
  const drivers = page.locator(".driver-bars button");
  await drivers.last().click();
  await page.locator(".cost-story h2").filter({hasText:"Adalimumab lowered costs"}).waitFor();
  await checkTone(page.locator(".cost-story h2 em"), "negative");
  await drivers.first().click();
  await checkTone(page.locator(".cost-story h2 em"), "positive");
  await checkTone(page.locator(".pulse-kpis button").first().locator(".metric-change"), "positive", "↑");
  await page.locator(".pulse-detail summary").click();
  await checkActuals(".pulse-key span b, .pulse-kpis strong");
  await page.locator(".pulse-months button").first().hover();
  await checkTone(page.locator(".pulse-key strong"), "negative", "↓");
  await page.locator(".pulse-kpis button").last().click();
  await page.getByText("Monthly comparison · Net fills").waitFor();
  await checkTone(page.locator(".pulse-kpis button").last().locator(".metric-change"), "positive", "↑");
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error("Reports overflow");
  await page.screenshot({ path: OUT + "/" + label + "-pulse.png" });
  await page.locator(".pulse-months button").first().click();
  await page.waitForURL(/month=2023-01/);
  await page.locator("#ledger tbody tr button").nth(1).click();
  const member = (await page.locator("#ledger tbody tr button").nth(1).innerText()).split(" ")[0];
  const history = await download(page.getByText(/Download member history/),"Summit-"+member+".csv");
  const part = gunzipSync(readFileSync("public/experience/history/"+bucket(member)+".csv.gz"));
  const matching = part.toString().split("\n").filter(line=>line.split(",")[1]===member);
  if(!matching.length || history.toString()!==[header,...matching,""].join("\n"))throw Error("Member CSV mismatch");
  const tabs = page.getByRole("navigation",{name:"Analytics sections"});
  const tab = async name => {
    await tabs.getByRole("link",{name,exact:true}).click();
    await tabs.locator('[aria-current="page"]').filter({hasText:name}).waitFor();
    if(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth)) throw Error(name+" overflow");
  };
  if(await tabs.getByRole("link").count()!==6)throw Error("Expected six tabs");
  await tab("Claims explorer");
  const tiles = page.locator(".month-grid button");
  if (await tiles.count() !== 24 || await tiles.locator(".metric-change").count() !== 12)
    throw Error("Missing monthly actuals or incorrect comparison period");
  await tiles.nth(12).click();
  await checkActuals(".calendar h2, .month-grid b, .calendar p b, #ledger tbody td:last-child");
  await checkTone(tiles.nth(12).locator(".metric-change"), "negative", "↓");
  await checkTone(tiles.nth(13).locator(".metric-change"), "positive", "↑");
  await checkTone(page.locator(".calendar p strong"), "negative", "↓");
  const calendar = page.locator(".calendar");
  await calendar.evaluate(el => el.scrollIntoView({block:"start",behavior:"instant"}));
  await page.mouse.move(1,1);
  if (await calendar.locator("button[aria-pressed=true]").count()!==2 ||
      await calendar.locator(".month-grid button[aria-pressed=true]").count()!==1) throw Error("Calendar selection mismatch");
  if (label==="mobile") await page.screenshot({path:OUT+"/"+label+"-monthly.png",animations:"disabled"});
  else await calendar.screenshot({path:OUT+"/"+label+"-monthly.png",animations:"disabled"});
  await page.locator(".calendar .viz-toggle button").nth(1).click();
  await checkTone(tiles.nth(12).locator(".metric-change"), "negative", "↓");
  await page.locator(".calendar .viz-toggle button").last().click();
  await page.locator(".month-grid button").last().click();
  await page.waitForURL(/month=2024-12/);
  await tab("Drug mix");
  await page.locator(".composition .viz-toggle button").last().click();
  await page.locator(".composition .viz-row").first().click();
  await page.locator(".composition .viz-row").nth(1).hover();
  if(await page.locator(".composition .viz-row").nth(1).evaluate(el=>getComputedStyle(el).color===getComputedStyle(el).backgroundColor))throw Error("Unreadable category");
  await page.locator(".composition h2").filter({hasText:"Non-specialty generic"}).waitFor();
  await page.getByText("Reference vs biosimilar").waitFor();
  await page.screenshot({path:OUT+"/"+label+"-mix.png"});
  await page.getByRole("button",{name:/Hyrimoz 40mg/}).click();
  await page.getByText(/Remove drug filter/).waitFor();
  await page.locator("#ledger tbody tr").first().getByText("Hyrimoz 40mg").waitFor();
  await tab("Utilization");
  await page.locator(".channels").filter({hasText:"Retail 90"}).click();
  await page.locator("#utilization .viz h2").filter({hasText:"Retail 90"}).waitFor();
  await page.getByRole("button",{name:/Inspect Retail 90/}).click();
  await page.getByText(/Remove lane filter/).waitFor();
  await page.locator("#ledger tbody tr").first().waitFor();
  await tab("Clinical trends");
  await page.locator("#clinical .viz-toggle button").last().click();
  await page.locator(".class-line").last().click();
  await page.locator(".class-line[aria-pressed=true]").waitFor();
  await page.getByLabel("Rank Therapeutic classes").selectOption("growth");
  await page.getByRole("button",{name:/Inspect GLP-1 /}).click();
  await page.getByText(/Remove class filter/).waitFor();
  await tab("Contract performance");
  const runModel=page.getByRole("button",{name:"Reprice claims"});
  await runModel.waitFor({timeout:30000});
  await page.screenshot({path:OUT+"/"+label+"-contract.png"});
  const model=page.getByTestId("model-results");
  const baseline=await model.innerText();
  const previewFee=page.getByLabel("Preview administration fee");
  await previewFee.fill("175");
  await page.getByText("No change in plan cost",{exact:true}).waitFor();
  await previewFee.fill("250");
  await checkTone(page.locator(".fee-preview h2 .metric-change"),"positive","↑");
  await previewFee.fill("75");
  await checkTone(page.locator(".fee-preview h2 .metric-change"),"negative","↓");
  await page.getByLabel("Preview administration fee").press("ArrowRight");
  await page.locator(".fee-preview button").click();
  if(!((await model.innerText()).includes(savings(.95))))throw Error("Fee preview mismatch");
  await page.getByRole("button",{name:"Restore contract"}).click();
  await page.getByText("Fees · $ per fill",{exact:true}).click();
  await page.getByLabel("Administration",{exact:true}).fill("0.75");
  await runModel.click();
  const changed=await model.innerText();
  if(!changed.includes(savings(1)))throw Error("Expected $1 per net fill. Got "+changed);
  await page.reload({waitUntil:"networkidle"});
  await model.waitFor({timeout:30000});
  if(await model.innerText()!==changed)throw Error("Scenario did not restore");
  await page.getByRole("button",{name:"Restore contract"}).click();
  if(await model.innerText()!==baseline)throw Error("Restore mismatch");
  const terms = await page.request.get(BASE + "/summit-cb23.txt");
  if(!terms.ok() || !(await terms.text()).includes("CB-23"))throw Error("Agreement unavailable");
  await page.getByText("Member benefit · calendar year",{exact:true}).click();
  await page.getByLabel("Generic copay $",{exact:true}).fill("12");
  await runModel.click();
  const totals = await model.locator("strong").allTextContents();
  const impact = model.locator(".metric-change");
  await checkTone(impact.nth(0), "negative", "↓");
  await checkTone(impact.nth(1), "positive", "↑");
  await checkTone(impact.nth(2), "neutral");
  if(totals[0].replace(/[↓()]/g,"")!==totals[1].slice(1) || totals[2]!=="$0" || !(await model.innerText()).includes("Cost shift only"))
    throw Error("Member cost transfer mismatch "+totals);
  await model.scrollIntoViewIfNeeded();
  await page.screenshot({path:OUT+"/"+label+"-cost-shift.png"});
  await page.getByText("Fees · $ per fill",{exact:true}).click();
  await page.getByLabel("Administration",{exact:true}).fill("0.75");
  await runModel.click();
  await model.locator(".transfer-note").filter({hasText:"Combined cost falls by $239,054.00"}).waitFor();
  await checkTone(impact.nth(1), "positive", "↑");
  await checkTone(impact.nth(2), "negative", "↓");
  await page.getByRole("button",{name:"Restore contract"}).click();
  log("Six analytics tabs, exact filters, agreement, member cost shift and contract replay passed");
  await tab("Financials");
  await openTherapy();
  await page.locator(".pulse-focus button").click();
  await page.waitForURL(/driver=glp1/);
  log("Monthly claims and indexed history loaded");
  await page.getByLabel("Driver", { exact: true }).selectOption("glp1");
  await page.locator("#ledger tbody tr").first().waitFor();
  await page.getByLabel("Claim search").fill("Ozempic");
  await page.locator("#ledger tbody tr").first().waitFor();
  const m = await page.getByLabel("Service month").inputValue();
  const filtered = await download(page.getByText(/Filtered CSV/),"Summit-"+m+".csv");
  const rows = filtered.toString().trimEnd().split("\n");
  if(rows.shift()!==header || !rows.length || rows.some(r=>!r.includes("Ozempic")))throw Error("Filtered CSV mismatch");
  await shot(page, `${label}-reports`);
  await page.getByText("Compare options",{exact:true}).click();
  await page.getByRole("heading", { name: "GLP-1 pricing" }).waitFor();
  await checkView("Opportunities");
  await page.locator(".claim-proof").filter({hasText:"$420K"}).waitFor();
  await page.getByRole("button",{name:"Inspect priced fills 2024-12"}).click();
  await page.locator(".proof-scroll tbody tr").first().waitFor();
  await page.locator(".proof-ledger").getByText("Next",{exact:true}).click();
  await page.locator(".proof-ledger").getByText("Previous",{exact:true}).click();
  if (await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)) throw Error("Claim proof overflow");
  await page.locator(".claim-proof").screenshot({path:OUT+"/"+label+"-proof.png"});
  log("Opened GLP-1 workspace and priced December fills");
  await page.getByRole("button",{name:"All opportunities"}).click();
  await page.locator(".pf-all").filter({hasText:"$2.79M"}).waitFor();
  if (await page.locator(".comparison").count()!==7) throw Error("Incorrect opportunity count");
  await page.locator(".review-sort button").last().click();
  await page.getByRole("button",{name:"Inspect GLP-1 pricing",exact:true}).click();
  await page.locator(".shortlist .review-sort button").last().click();
  await page.locator(".comparison").first().click();
  if(await page.locator(".shortlist h2").innerText()!==await page.locator(".decision-summary b").first().innerText())throw Error("Candidate mismatch");
  await page.locator(".shortlist .review-next").click();
  await page.getByLabel("Evidence note").waitFor();

  await page.getByRole("button", { name: /Candidates/ }).click();
  await page.getByRole("heading", { name: "Gap-matched shortlist" }).waitFor();
  const cards = await page.locator(".candidate-card").count();
  if (cards < 1) throw new Error("No candidate cards");
  log(`Candidates: ${cards}`);

  await page.getByRole("button", { name: /Diligence/ }).click();
  await page
    .getByRole("heading", {
      name: /Waltz|Levrx|Scripta|Free Market|Amazon|Navitus|Smith|Rightway|Cost Plus|GLP-1|Judi/i,
    })
    .first()
    .waitFor();
  await page.getByLabel("Evidence note").fill("Review smoke note");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("Evidence note added to the decision record.").waitFor();
  await page.getByRole("button", { name: "Advance stage" }).click();
  await page.reload({waitUntil:"networkidle"});
  await page.getByText(/4 of 7 gates complete/).waitFor();
  await page.getByRole("button", { name: /Diligence/ }).click();
  await page.getByText("Review smoke note", {exact:true}).waitFor();
  log("Diligence note and stage restored");

  await page.getByRole("button", { name: /Economics/ }).click();
  await page
    .getByRole("heading", { name: "Year-one intervention case" })
    .waitFor();
  await page.locator('input[type="range"]').first().fill("10");
  await checkTone(page.locator(".scenario-results .base strong"), "negative");
  const before = await page
    .locator(".scenario-results .base strong")
    .innerText();
  await page.locator('input[type="range"]').first().fill("50");
  const after = await page
    .locator(".scenario-results .base strong")
    .innerText();
  if(!before.startsWith("($") || !before.endsWith(")") || !after.startsWith("$")) throw Error("Net result sign mismatch");
  await checkTone(page.locator(".scenario-results .base strong"), "positive");
  await checkTone(page.locator(".decision-summary strong"), "positive");
  log(`Economics base loss=${before} savings=${after}`);

  await page.getByRole("button", { name: /Decision/ }).click();
  await page.getByRole("heading", { name: "Evaluation gates" }).waitFor();
  const gates = await page.locator(".gates > div").count();
  if (gates !== 7) throw new Error(`Expected 7 gates, got ${gates}`);
  log(`Decision gates: ${gates}`);

  await shot(page, `${label}-workspace`);
  for (const step of [5,6,7]) {
    await page.getByRole("button", {name:/Diligence/}).click();
    await page.getByRole("button", {name:step === 7 ? "Record decision" : "Advance stage",exact:true}).click();
    await page.getByText(step + " of 7 gates complete").waitFor();
  }
  const candidate = await page.locator(".decision-summary b").first().innerText();
  await page.getByRole("button",{name:"Save to action plan",exact:true}).click();
  await page.getByLabel("Decision notes").waitFor();
  await page.waitForFunction(() => document.querySelector("textarea")?.value.includes("Review smoke note"));
  await checkView("Action plan");
  await checkTone(page.locator(".roadmap h2 span"), "positive");
  await page.locator(".review-steps button").nth(2).click();
  await page.locator(".roadmap h2").first().filter({hasText:"Pilot"}).waitFor();
  await page.getByLabel("Owner", {exact:true}).fill("Demo lead");
  await page.getByRole("button",{name:"Outcomes",exact:true}).click();
  await page.locator('input[type=range]').fill("60");
  await page.getByText("Create client brief →").click();
  await checkView("Client brief");
  await checkTone(page.locator(".paper-metrics strong").nth(1), "positive");
  await checkTone(page.locator(".paper-metrics strong").last(), "positive");
  const brief = await page.locator(".client-paper").innerText();
  for (const value of [candidate, "Review smoke note", "Demo lead", "60%", after])
    if (!brief.toLowerCase().includes(value.toLowerCase())) throw Error("Brief missing " + value);
  await page.locator(".sensitivity .driver-months button").last().click();
  await checkTone(page.locator(".sensitivity h2 span"), "positive");
  if(!(await page.locator(".sensitivity h2").innerText()).includes(after))throw Error("Full attainment mismatch");
  await page.getByLabel("Brief attainment").fill("65");
  await page.reload({waitUntil:"networkidle"});
  await page.locator(".sensitivity h2").filter({hasText:"65%"}).waitFor();
  await page.locator(".paper-top small").filter({hasText:"Pilot"}).waitFor();
  await page.getByText("▷ Present").click();
  for (let i=0; i<5; i++) await page.getByText("Next →",{exact:true}).click();
  await page.getByText("Open client brief").click();
  await page.locator(".client-paper").waitFor();
  log("Five pages, driver, decision, owner, economics and presentation passed");
  await page.emulateMedia({media:"print"});
  if (await page.locator(".work-list:visible").count()) throw Error("Navigation in print view");
  await page.emulateMedia({media:"screen"});
  await page.goto(BASE + "/reports?driver=specialty#bench", {waitUntil:"networkidle"});
  await page.locator("#support #bench").waitFor();
  await page.getByLabel("Show exact annual dollars").check();
  const financial = page.locator("#cost");
  const costCell = key => financial.locator('[data-component="' + key + '"]');
  const exactUsd = cents => (cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
  for (const [unit, scale] of [["PMPM", current.lives], ["Annual totals", 1]]) {
    await financial.getByRole("button",{name:unit,exact:true}).click();
    for (const key of ["net","plan","memberPaid","admin","received"]) {
      if (await costCell(key).locator("td").nth(1).innerText() !== exactUsd(current[key]/scale))
        throw Error("Bad " + key + " amount in " + unit);
    }
    await checkTone(costCell("memberPaid").locator(".metric-change").first(),"positive","↑");
    await checkTone(costCell("received").locator(".metric-change").first(),"positive","↑");
    await checkTone(costCell("specialtyNet").locator(".metric-change").first(),"negative","↓");
    if(unit === "PMPM") {
      await financial.evaluate(el => el.scrollIntoView({block:"start",behavior:"instant"}));
      if (label==="mobile") await page.screenshot({path:OUT+"/"+label+"-pmpm.png",animations:"disabled"});
      else await financial.screenshot({path:OUT+"/"+label+"-pmpm.png", animations:"disabled"});
    }
  }
  log("Monthly actuals, direction, gross to net and year-over-year comparisons passed");
  await tab("Claims explorer");
  await page.getByText("Downloads & methodology",{exact:true}).click();
  await page.locator("#files[open]").waitFor();
  const monthly = (await page.getByLabel("Service month").inputValue())+".csv";
  for(const file of [monthly,"members.csv","2023.csv.gz","2024.csv.gz"]){
    const control = file===monthly ? page.locator("#files button") : page.locator("#files a[download]");
    const saved = await download(control.filter({hasText:file}),file);
    const raw = readFileSync("public/experience/"+file+(file===monthly?".gz":""));
    const archive = file.endsWith(".gz");
    if(!(archive?gunzipSync(saved):saved).equals(archive||file===monthly?gunzipSync(raw):raw))
      throw Error("Downloaded contents mismatch "+file);
  }
  log("Monthly, annual, eligibility, filtered and member downloads passed");
  await page.getByRole("link",{name:"Overview",exact:true}).click();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Client", {exact:true}).selectOption("2");
  await page.getByLabel("Focus driver").selectOption("specialty");
  await page.getByText("Explore analytics →").click();
  await page.locator("#scenario-ledger").waitFor();
  await page.getByRole("link",{name:"Opportunities",exact:true}).click();
  await page.waitForURL(/opp=specialty/);
  await page.getByText("Harborline Foods",{exact:true}).first().waitFor();
  await page.getByRole("link",{name:"Action plan",exact:true}).click();
  await page.getByLabel("Decision notes").waitFor();
  if (await page.getByLabel("Decision notes").inputValue()) throw Error("Notes leaked into second client");
  await page.getByLabel("Client", {exact:true}).selectOption("0");
  await page.getByRole("heading",{name:"Client overview"}).waitFor();
  log("Print layout, prior links and employer change passed");
  await page.getByRole("button",{name:/Find or jump/}).click();
  await page.getByRole("textbox", {name:"Find a destination"}).fill("Data administration");
  await page.getByRole("link",{name:/^Data administration/}).click();
  await page.waitForLoadState("networkidle");
  const run = page.getByRole("button", {name:"Run validation"});
  await run.click();
  await page.getByText("Blocked", {exact:true}).waitFor();
  await page.getByLabel("Built-in claims file").selectOption("clean");
  await run.click();
  await page.getByLabel("Simulated profile").selectOption("reviewer");
  await page.getByRole("button",{name:"Approve batch"}).click();
  await page.reload({waitUntil:"networkidle"});
  await page.getByText("Approved",{exact:true}).waitFor();
  await page.getByLabel("Intake employer").selectOption("acme");
  await page.getByText("No batches checked yet.").waitFor();
  if (errors.length) throw Error(errors.join(", "));
  log("Intake validation, approval, reload and employer switch passed");
  await page.close();
}

const browser = await chromium.launch({ headless: true, channel: process.env.CHROME_CHANNEL || undefined });
try {
  await runViewport(browser, "desktop", { width: 1440, height: 900 });
  await runViewport(browser, "mobile", { width: 390, height: 844 });
  console.log(JSON.stringify({ ok: true, results }, null, 2));
} catch (err) {
  console.error(
    JSON.stringify({ ok: false, error: String(err), results }, null, 2),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
