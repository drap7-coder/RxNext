# RxNext · Summit Industries

Start at / for Overview. Select a driver and follow Analytics, Opportunities,
Action plan and Client brief. Claims are inside Analytics. Outcomes are an
Action plan tab. Settings & demo tools contains data administration and the
internal pilot. On mobile use Find or jump to reach these tools.

Summit Industries is the default fictional employer. Test Employer · GLP-1
is a separate one-member case. Test Employer · PBM audit has two employees
and deliberate invoice errors. The other three clients use projections.
No confidential or real member data belongs in this public demonstration.

See the [employer review and strategy audit](STRATEGY-AUDIT.md) for the decision, public benchmarks, reconciliation and limitations.

## Reconcile a single member

Choose **Test Employer · GLP-1** on Overview or open `/?client=glp1-test`.
The [test agreement](public/glp1-test-agreement.txt) covers one fictional member
with one approved $1,000 brand GLP-1 fill per month. Both years have 12 fills,
$12,000 net cost and $1,000 PMPM. The 24-month total is $24,000. Expect zero
growth. In Opportunities the 10% alternative changes each fill to $900.
Twelve $100 differences yield $1,200 annually at full adoption and attainment
with no fees. Download the priced claims to verify each row. Open any month under Financials, then
select the member to see all 24 fills. In Contract performance, a $10 preferred
brand copay shifts $120 from plan to member in 2024. Restore the agreement
to return to the original terms.

The [generator](scripts/control.mjs) shares Summit’s pricing, totals and
CSV analysis. It writes separate files under `public/glp1-test/`.
Use `node scripts/pressure-test.mjs --control-only` to refresh those files
and `src/lib/control.json`. With the site running, set `BASE_URL` and run
`node scripts/check-control.mjs` for the browser reconciliation.

## Audit a PBM invoice

Choose **Test Employer · PBM audit** or open `/?client=audit-test`. Under
`/reports?client=audit-test#contract`, compare 48 synthetic fills with
[agreement AT-24](public/audit-test-agreement.txt). Two employees each
fill one prescription per month. Each year their combined payments total
$2,154 ($150 in deductibles, $504 in copays and $1,500 in coinsurance).
The audit holds those payments fixed. Net plan cost reconciles to $35,486.20
in 2023. In 2024, two ingredient overcharges ($50 in March and $100 in
September) and a $40 rebate shortfall in June raise billed net cost to
$35,676.20. Select any exception to open the claim. Opportunities exclude
the three disputed fills. Contract scenarios start from the corrected cost.

All three claim exports append `copay`, `coinsurance`, `contractDiscountPct`,
`effectiveDiscountPct`, `expectedIngredient`, `expectedRebate`, `pricingVariance`
and `complianceStatus`. Monetary amounts are signed integer cents. Discounts
are percentages (18 means 18%). Compare `expectedRebate` with `received`.
Positive variance means excess billed plan cost. With the site running,
set `BASE_URL` and run `node scripts/check-audit.mjs`. Set
`CHROME_CHANNEL=chrome` to use an installed Chrome browser.

## Reproduce the files

Use Node 24. After npm ci, run npm run experience to regenerate monthly CSVs,
annual gzip files, the eligibility roster, pricing tape and src/lib/experience.json.
The same command refreshes analytics, src/lib/attribution.json and history. After changing the simulation,
run node scripts/stress.mjs to refresh the ten replications.
Verify with node scripts/audit-experience.mjs and node scripts/check-history.mjs. Commit
the generator and JSON together. npm run build regenerates the files, fails
on summary drift, then reads back the exports before building the site.
npm run dev also generates files. No external data connection is needed for
the generator. npm test and npm run lint check the application. With Playwright
and Chromium available, run node scripts/review-smoke.mjs against BASE_URL.

## Summit scope

2023–24, one seeded commercial population. Exactly 25,000 IDs across both
years. 2,000 entries replace 2,000 exits, keeping 23,000 enrolled each month. Mixed
household roles, generated ages, sex, maintenance fills, acute seasonality,
mail supply, variable refill gaps, GLP-1 starts, adalimumab switching,
specialty outliers and failed/reversed adjudications. Clinical indications,
full formularies, NDCs, family accumulators, coordination of benefits, medical claims
and actual remittances are out of scope. The geography, family structures,
therapy mix, price schedule, tiered benefits and contract terms are illustrative.
Do not use to predict a real employer or for member-level clinical analysis.

## Verification

scripts/audit-experience.mjs checks month-level eligibility, sequential unique
event IDs, reversal links, zero rejected dollars, signed components, net fill
counts and dollar totals, annual archives versus monthly files, product,
channel and group aggregates, users, concentration and lipid coverage.
CSV amounts are integer cents. Paid records add one fill, reversals subtract
one and rejections count zero. Apply that sign to raw quantity and days;
financial columns already have signs. Service months use inclusive eligibility.
The rx field is a member/product grouping, not a real prescription number.

Net employer cost = ingredient + dispensing fee − member payment + administration
− contractual product credits. The four drug groups explain net change through
days, product mix, within-product daily cost and member cost sharing. Product
rankings show the same change by drug. Monthly changes use annual change / 12.

## Price the synthetic alternatives

The [opportunity check](scripts/opportunities.mjs) runs the single-member case
in both years first. It then prices Summit’s 2024 final paid fills using the
[same offers](src/lib/claims/interventions.mjs). Eligibility comes from the
roster and synthetic claim fields. Rejections and canceled fills drop out.
Each fill contributes its largest positive difference once. Members can
appear in multiple groups and are counted distinctly for the portfolio.
Each monthly drilldown and annual evidence CSV rereads the underlying claims
and reconciles amounts in cents with the [build summary](src/lib/screens.json).

Gross potential is current plan cost less the alternate plan cost. The model
holds member payments fixed and applies adoption, the share of quoted savings
secured and attainment before deducting year-one fees and implementation once.
Full contract scenarios are separate alternatives. Clinical suitability,
access and real prices would need independent validation. All vendors, offers,
rankings and outcome scenarios are illustrative.

## Choose an opportunity portfolio

Open `/solutions?client=summit` to select offers. The two largest gross
opportunities are selected by default. They cover 2,936 fills and 345 unique
members. The default case shows $1.45M gross and $590K modeled net. Expand
**Exact amounts** for the unrounded totals. Changing the selection never
reassigns a fill to a different offer. The build groups members by the exact
set of offers on their winning fills, so each member counts once in any subset.

The portfolio action plan and printable client brief use the selected offers
and the same saved assumptions as each individual review. Removing an offer
preserves its notes and assumptions. Selections are local to each employer
and browser. No measured savings or medical benefit claims are included.
Run `node scripts/check-portfolio.mjs` with BASE_URL set to the running site
to verify the selection, print view, ownership and handoff on desktop and mobile.

## Published context

[Navitus 2024 commercial snapshot](https://navitus.com/drug-trend-reports/2024-snapshot/)
provides the non-specialty generic rate, net total PMPM trend, utilization
and cost-per-day comparisons. The comparison adds back member payments and
excludes administration. Manufacturer fees are not separately modeled.
[MedOne 2024 report](https://medone-rx.com/news/medone-releases-2024-drug-trend-report)
provides directional net and specialty PMPM comparisons. Neither represents a
matched national population. These publications informed scenario calibration;
agreement is not out-of-sample validation. No third-party claim rows were used.

## Meeting

Open /?present=1 for a six-screen walkthrough. Use arrow keys and Escape.
Speaker notes are visible on screen. The overview links to transactions,
the action plan and a printable client brief. Case information stays in
this browser and is scoped to the scenario. Ask RxNext uses keyword rules.
The Foundry starter is separate. Leave CLAIMS_DATA and NEXT_PUBLIC_CLAIMS_DATA
unset or set to demo.

### Advisor workflow and validation

Use Find or jump (⌘/Ctrl K) to navigate. Guided questions answer immediately. Ask submits typed questions using local keyword rules. The answer number confirms repeated submissions. Analytics connects both claim histories to six tabs. Other fictional employers retain their projection view.

## Synthetic agreement and replay

The [CB-23 schedule](public/summit-cb23.txt) defines the fictional Summit benefit. The generator sorts requests by member and date before applying eligibility, supply and approval checks. Simulated exception inputs can be corrected or abandoned. The [pricing engine](src/lib/claims/contract.ts) applies fictional AWP, ceilings, dispensing, individual accumulators and rebates. The independent export audit recomputes the contract in cents. Tier, AWP, ceiling, deductible, PA status and product rebate basis points are appended to the original schema.

Open /reports#contract to reprice 2024 net fills. The browser loads a synthetic binary of final fills, with four unsigned 32-bit words per fill for flags, AWP cents, ceiling cents and product rebate basis points. It contains no member identifiers. The first-fill flag resets accumulators. Repricing changes no historical reports. It saves only the last calculated terms in browser storage. Admin, member payments and rebate guarantees are separate so cost shifts can be distinguished from combined savings.

Run `npm run experience` to regenerate the synthetic experience and read it back. Run `npm run stress` to refresh ten seeded replications and `npm run stress -- --check` to compare them with the committed results. This measures model sensitivity, not accuracy for a particular employer. Public benchmarks are directional. No client contract, eligibility file or actual rebate invoice was used.

### Public product comparisons

These are workflow references, not tests of authenticated competitor software.

- [Innovu for advisors](https://www.innovu.com/solutions/advisors-copy) and [pharmacy analysis](https://www.innovu.com/product-information/pharmacy-program-analysis-ppa) connect high-level reporting with detailed investigation and plan design. For a consulting firm, the next step is a cross-client review queue with credible peer cohorts.
- [Optum Rx](https://business.optum.com/en/pharmacy-benefit-management/pbm-experience/plan-management.html) ties claims and eligibility to service cases. RxNext action plans are browser-local and lack shared ownership and access controls.
- [RxSense RxIQ](https://www.rxsense.com/rxiq-business-intelligence) describes drilldowns, alerts and historical repricing. RxNext supports investigation but does not run carrier repricing or monitor live feeds.
- [Rightway](https://www.rightwayhealthcare.com/resources/blog/pbm-reporting-and-analytics) describes recurring employer reviews. RxNext can present recommendations but cannot verify actual intervention outcomes.
- [PSG](https://www.psgconsults.com/solutions/artemetrx/extend/) illustrates saved reports and drug lookup. [Power BI](https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-drillthrough) and [Tableau](https://help.tableau.com/current/pro/desktop/en-gb/actions_dashboards.htm) illustrate carrying context into a drilldown. Test this by saving a filtered claims view and returning to it.

## Synthetic downloads and member history

The 24 monthly CSVs and 256 member history partitions are stored as gzip
files. Next.js rewrites their original .csv URLs and sends Content-Encoding
gzip so browsers receive plain CSV. Serve with Next.js and verify these
headers on a preview before release. A bare static file server will not
apply these rules. The eligibility roster and contract tape stay unchanged.
The annual .csv.gz downloads remain compressed archives.

When upgrading an existing checkout, move the old generated public/experience
directory outside public before regeneration. Raw CSVs would otherwise take
precedence over rewritten paths. The generator checks the expected 284 files
and a 64,000,000-byte dataset budget. At 25,000 lives the local build uses
about 56 MB, including about 15 MB for the history index. This excludes
framework output and hosting overhead.

Each history lookup fetches one partition and filters by exact member ID.
Each file contains multiple fictional members. Partitioning provides no
access control. Run node scripts/check-history.mjs after generation to
verify every indexed event. With the server running, use
`BASE_URL=http://127.0.0.1:3000 node scripts/check-assets.mjs --served`
to compare all browser-facing file contents with the local build. The
browser walkthrough also verifies filenames and downloaded contents.

The strict parser in src/lib/claims/synthetic.mjs accepts only the generator's
unquoted schema. Keep real files out of this workflow. A private implementation
of ClaimsReader must authenticate and authorize each request on the server,
return only permitted records, and replace public monthly and export paths too.

## Claims intake walkthrough

Open /intake. Alex can run the duplicate, eligibility and net-cost failures,
then validate the balanced sample. Test Employer uses its single December claim. Switch to Sam to approve it.
Jo can only view Summit intake. Change employers to see independent activity.
A reload restores the history for the selected advisory employer, defaulting
to Summit for unknown names. The intake selector changes only this page.
These examples have no effect on analytical claims or report totals.

Run node scripts/check-intake.mjs to exercise the policy, validation, replay,
stale-write and employer checks. The sample policy is confined to intake.
All roles can be selected by anyone. Browser storage is editable and local.
The intake log is a demo history, unsuitable as security audit evidence.
Opportunity notes, candidate and gate now persist together in the existing
scenario-specific case. Old unscoped decision records are deliberately ignored
because their owner cannot be determined.

Before private use, derive identity and employer grants from a verified
server session, enforce them on every read, write and export, and replace
the browser store with transactional tenant-scoped records, immutable audit
events and tested restore procedures. Never pass real records to the demo.
