import { chromium } from "playwright";
import { mkdirSync } from "fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.OUT || "/tmp/rxnext-review";
mkdirSync(OUT, { recursive: true });

const results = [];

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

  await page.goto(`${BASE}/reports`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Employer experience" }).waitFor();
  await page.locator(".pulse-kpis button").last().click();
  await page.getByText("Monthly comparison · Net fills").waitFor();
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error("Reports overflow");
  await page.screenshot({ path: OUT + "/" + label + "-pulse.png" });
  await page.locator(".pulse-months button").first().click();
  await page.waitForURL(/month=2023-01/);
  await page.locator("#ledger tbody tr button").nth(1).click();
  await page.getByText(/Download member history/).waitFor();
  await page.locator(".pulse-focus button").click();
  await page.waitForURL(/driver=glp1/);
  log("Monthly claims and indexed history loaded");
  await page.getByLabel("Driver", { exact: true }).selectOption("glp1");
  await page.locator("#ledger tbody tr").first().waitFor();
  await page.getByLabel("Claim search").fill("Ozempic");
  await page.locator("#ledger tbody tr").first().waitFor();
  await shot(page, `${label}-reports`);
  await page.goto(`${BASE}/solutions?opp=glp1`);
  await page.getByRole("heading", { name: "GLP-1 therapies review" }).waitFor();
  log("Opened GLP-1 workspace");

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
  const before = await page
    .locator(".scenario-results .base strong")
    .innerText();
  await page.locator('input[type="range"]').first().fill("50");
  const after = await page
    .locator(".scenario-results .base strong")
    .innerText();
  log(`Economics base before=${before} after=${after}`);

  await page.getByRole("button", { name: /Decision/ }).click();
  await page.getByRole("heading", { name: "Evaluation gates" }).waitFor();
  const gates = await page.locator(".gates > div").count();
  if (gates !== 7) throw new Error(`Expected 7 gates, got ${gates}`);
  log(`Decision gates: ${gates}`);

  await shot(page, `${label}-workspace`);
  await page.goto(BASE + "/intake", {waitUntil:"networkidle"});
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
