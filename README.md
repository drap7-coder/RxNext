# RxNext

Synthetic pharmacy benefit intelligence demo. Use fictional plan names only.
Home, Reports and Opportunities share one model. Edit assumptions in Reports.
The browser stores assumptions locally. There is no authenticated backend.

## Reconcile a scenario

In Reports, select a cost driver to see its events. Choose All events and clear
the search to compare the ledger with the projected monthly spend. Download CSV
exports every matching event, including rows beyond the visible page.
Print / PDF prints the current view, including the visible ledger page.

The model rounds annual spend divided by 12 to cents, applies trend, and
allocates 91.8% of monthly variance using pressure weights and specialty share.
The remainder is an explicit balance. The generator models cost allocations,
not actual drug unit prices or utilization. Original payments cancel against
reversals, rejected events contribute zero, and settlement lines represent
modeled cost exposure. IDs are stable within this fictional scenario.

Opportunity exposure uses only positive monthly variance multiplied by 12
for the annual case. Existing browser-created opportunities from older versions
remain in storage and are excluded from scenario totals. Rankings, confidence,
deadlines and secondary clinical metrics are illustrative. Savings ranges
are sensitivities, not validated outcomes. Actions are a prototype.

## Verification

Use Node 24 and npm ci, then npm test, npm run lint and npm run build.
Run python3 -m unittest discover pbm-foundry/tests and
python3 pbm-foundry/scripts/validate_starter.py for the standalone starter.
With Playwright and Chromium available, run node scripts/review-smoke.mjs
against a running app using BASE_URL. See .github/workflows/verify.yml.

Leave CLAIMS_DATA and NEXT_PUBLIC_CLAIMS_DATA unset or set to demo at build.
Other modes are blocked. Never supply real claims. Foundry is separate.
HANDOFF.md documents a historical iteration.

## Consulting meeting

Open /?present=1 for the six-screen leadership walkthrough. Arrow keys
navigate and Escape exits. Speaker notes are visible to everyone on screen.
Choose a fictional employer on the overview before presenting. Select a
driver and inspect the ledger, compare solutions and save a candidate to
the action plan. Open Outcomes to simulate attainment and Client brief to
print the recommendation. The Firm pilot page is for internal discussion.

The action plan is browser-local and scoped to the complete plan scenario
and driver. Changing assumptions creates a separate record. Reset scenario
clears the selected scenario's plans and returns to ACME. The guided
question box uses keyword rules only. No client information belongs here.
