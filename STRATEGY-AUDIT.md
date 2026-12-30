# RxNext | Employer pharmacy review

**Decision for Summit Industries — renegotiate the GLP-1 proposal before funding.** It targets the largest increase, but the proposed $85,000 cost exceeds even the full modeled benefit of $65,473. The next conversation should be about eligible volume, pricing and continuity of care.

**Product judgment — ready for a synthetic employer review.** The ledger and contract arithmetic withstand reconciliation. The employer story is credible as an illustration. The demo cannot establish clinical appropriateness, market competitiveness, vendor performance or achievable savings for a real plan.

This review compares the local changes on `feature/claims-calibration` with base `07a8aad`. It covers the fictional 2023–24 Summit population. The other employers use projections and have no underlying claim histories. No public benchmarks were used as member records or as targets for this revision.

## 1. Start with the dollars

Net employer cost rose from $26,550,463.62 to $28,204,700.36. Enrollment was flat at 276,000 member-months per year. Cost per member per month (PMPM) rose from $96.20 to $102.19, up 6.23%. Across both years, the 25,000 distinct people include 5,100 without transactions. There are 23,000 covered lives each month and 522,512 transactions across both years.

| Component | Annual change | Employer action |
|---|---:|---|
| GLP-1 | $1,039,257.60 | Test starts, continuation, eligibility and member access |
| Other traditional | $609,752.90 | Separate utilization from within-product cost and check channel terms |
| Other specialty | $108,364.67 | Review product mix and the largest changes in cost per day |
| Adalimumab | ($274,219.88) | Monitor continuity and net cost after switching |
| Earned rebates pending receipt | $171,081.45 | Reconcile against contract deadlines and remittances |
| **Net increase** | **$1,654,236.74** | **All components reconcile in cents** |

Positive drug-group changes total **$1,757,375.17** before the adalimumab offset and receipt timing. This is the screening base. It can exceed the total increase. No assumption that all of it is avoidable is warranted. Removing receipt timing yields $1,483,155.29 of growth on earned credits, or 5.59%. All four modeled 2024 guarantee pools earned at least their floors. The outstanding balance alone provides no evidence of a contractual breach.

GLP-1 accounts for 62.8% of the total increase. Users rose from 849 to 1,003. Additional days contributed $880,557.67, product mix $168.63 and within-product cost per day $245,979.30. Higher member payments offset $87,448.00 for the employer. Wegovy contributed $481,360.76 of the same total when grouped by product. Never add the product and component views together.

The [CSV readback](scripts/pressure-test.mjs) reconstructs these figures after excluding rejected requests and netting reversals. [Attribution](src/lib/attribution.ts) changes days first, then product mix, then within-product cost per day, then member payments. New products enter at current rates in the mix step. The decomposition depends on order. The rate effect includes channel, negotiated terms, administration and earned rebates. It cannot isolate manufacturer inflation. The [contract](public/summit-cb23.txt) allocates receipts by service month. Claims are insufficient to verify actual settlement dates.

## 2. Compare like measures

| Question | Summit | Public reference | Interpretation |
|---|---:|---:|---|
| 2024 plan plus member PMPM trend, excluding administration | 5.97% | 7.0% | [Navitus commercial snapshot](https://navitus.com/drug-trend-reports/2024-snapshot/) includes manufacturer fees. Summit models receipts only. Its 6.23% employer trend has a different basis. |
| 2024 growth in supplied days / net cost per day | 2.73% / 3.15% | 3.1% / 3.8% | [Navitus methodology](https://navitus.com/drug-trend-reports/2024-snapshot/) separates utilization and cost. Compound the rates to get total growth. |
| 2024 nonspecialty generic dispensing | 89.4% | 89% | Similar on an input used for calibration. This does not validate the rest of the distribution. |
| 2023 specialty monthly users / gross spend share | 1.13% / 44.1% | 1.1% / 48.6% | [Kent State business review, CVS employer column, p. 2](https://www-s3-live.kent.edu/s3fs-root/s3fs-public/file/RFP%202003%20-Kent%20State%202023%20Annual%20Business%20review.pdf?VersionId=xK8nObSUq3iWhj8vpwrKp3iIOmVHzmuP) separates the benchmark from the university. |
| 2023 days supplied PMPM | 27.10 | 35.08 | Same CVS employer column. Summit is about 23% lower. Investigate maintenance fill frequency and the limited drug list before drawing utilization conclusions. |
| 2024 net PMPM / specialty PMPM | $102.19 / $45.68 | $67.39 / $24.13 | [MedOne commercial report](https://medone-rx.com/news/medone-releases-2024-drug-trend-report) shows materially lower amounts. Differences in employer mix, benefits and accounting preclude a savings estimate. |

The [New Jersey SHBP report, pp. 3–7](https://nj.gov/treasury/pensions/documents/pdf/trend/shbp-pharmacy-trend-update-6.25.25.pdf#page=3) distinguishes spend rank, contribution to trend, utilization, drug mix and member cost. Its pre-rebate dollar levels should stay separate from Summit’s net figures. The [ten synthetic replications](src/lib/replicates.json) put plan PMPM between $101.07 and $108.08. Summit has the lowest combined trend of the ten. Those draws share assumptions. They cannot validate a population or establish a confidence interval.

## 3. Test what changes the recommendation

At 35% adoption and an 18% reduction on the adopted share of the GLP-1 increase, the program loses **$19,527** at full attainment and **$35,895** at 75% attainment. With no program, incremental fees and modeled savings are both zero. At 75% attainment, seek a price at or below **$49,104.92** or substantiate at least **61% adoption** at the existing price, in whole percentage points. At 65% adoption, the same model shows $6,195 of year-one savings. These are conditional scenarios. No observed uptake or vendor quote supports them.

The [action plan](src/components/Decision.tsx) lets a reviewer test combinations before saving one. The [client brief](src/app/page.tsx) identifies a decision, owner, date, cost ceiling and access checks. This applies the principle of testing the same choice across different futures described by [BCG](https://www.bcg.com/publications/2020/four-scenarios-assess-business-resilience). RxNext's thresholds and weights are illustrative choices.

## 4. What the audit changed

| Finding in the base version | Local change |
|---|---|
| A 36.9% contributor fell out of the action workflow | [All five components](src/lib/employer.ts) now carry through to the brief. The selected product links to matching claims in its latest month. |
| Outstanding earned credits looked like recurring opportunity | Separate settlement work from drug interventions. Show earned and received growth separately. |
| Member costs could rise even when a contract comparison suggested savings for everyone | [Replay](src/components/ContractModel.tsx) calls out mixed results and distinguishes the combined change from a transfer. |
| Unsubstantiated review dates, scores and illustrative weight bars suggested audited vendor evidence | [Matching](src/lib/solution-matching.ts) exposes the actual 60% objective and 40% keyword calculation. The catalog still contains subjective ratings. Evidence, pricing, exceptions and vendor terms require independent review. |
| Fixed deadlines, lost fee splits and arbitrary scenario multipliers weakened the handoff | [Opportunities](src/app/solutions/page.tsx) reads saved assignments and deadlines, retains implementation costs and uses the same [economic model](src/lib/studio.ts) as the action plan. |

## 5. Next evidence to obtain

1. **Prove workflow value.** Give two advisors the same fictional cases in opposite order. Measure time to a defensible recommendation, unexplained dollar differences and whether another reviewer can reproduce the decision. The internal pilot’s 25% time reduction is a target only.
2. **Validate the model before selling outcomes.** Seek independent aggregate benchmarks by population and benefit design. Require evidence for adoption, ongoing costs, access and the counterfactual trend. Do not sum overlapping intervention and contract scenarios. Separate financial, benefit and clinical checks as discussed in [Milliman’s PBM audit overview](https://advice.milliman.com/en/insight/why-pbm-audits-help-employer-sponsored-plans-drug-costs).
3. **Keep the demo synthetic.** Public downloads, a browser-local worklist and simulated approvals are appropriate for this walkthrough. A real product needs a separately governed environment with authenticated tenant access, protected ingestion and exports, reconciliation to remittances, immutable access records and tested recovery. No security certification or real-data readiness claim follows from this review.
