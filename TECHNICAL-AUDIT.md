# RxNext engineering review

Scope covers the synthetic demonstration on feature/claims-calibration. Evidence comes from source inspection, generated local file sizes, automated tests and browser checks. Priorities reflect likely impact during a consulting review. No production timing, security certification or real client data was available.

## Completed in this release

- Extracted [DriverGraphic](src/components/DriverGraphic.tsx) from the overview. The opening slides reuse the animated Flow and label the selected driver. The ring is optional. Widths use absolute monthly movement, so an offset can have a large arc. The headline uses net change. Do not interpret arc proportions as shares of net growth.
- [TrendChart](src/components/TrendChart.tsx) compares matched months with links into reports. Cost, PMPM and fills share a single chart. Keep the year colors fixed. Green and red on signed values mean increase and decrease, including when higher cost is undesirable.
- Consolidated shared percentage formatting and rounded change labels in [format.ts](src/lib/format.ts). The source ledger remains in cents. Rounded figures may not sum exactly. Added [format tests](src/lib/format.test.ts).

## Current implementation

Member history uses a single indexed partition. The strict synthetic parser validates the generated schema and signed cents. Independent build checks reconcile the exports. The Playwright walkthrough in scripts/review-smoke.mjs covers the five primary destinations, supporting links, presentation, print layout, client switching and intake on desktop and mobile. Run it separately from the CI checks.

## Remaining priorities

1. **Separate scenario state from rendering.** [Overview](src/app/page.tsx) still owns plan switching, browser history, local records, guided formulas and slides. [Solutions](src/app/solutions/page.tsx) and [Reports](src/components/Experience.tsx) are also large. Extract one typed route and client-state hook before adding screens. In [employer.ts](src/lib/employer.ts) historical mode depends on JSON equality with the current fixture. Version saved scenarios and key historical mode by explicit ID. Test a saved client after regenerated data, a custom scenario and browser Back.
2. **Make the next visual explain the recommendation.** Add a price, volume and mix bridge for the selected driver, with separate rebates and an explicit residual for new or discontinued products. Require exact reconciliation to annual change and a claims link for each component. Reuse the graphic in the brief. Avoid extra decorative animation competing with the driver flow.

## Before real client use

Keep this public site synthetic. [The generator](scripts/employer.mjs) produces public files, and saved actions live in the browser. A private pilot requires a separately reviewed data architecture, authenticated client-scoped access, protected storage, retention rules and access logs. Verify that one client's users cannot access another client's records or exports. Treat modeled savings as assumptions until validated against actual contract terms and outcomes.
