import { useState } from "react";
import type { ReportYear } from "@/lib/employer";
import { money, summaryMoney } from "@/lib/format";
import { useReport, type Mix } from "./ReportContext";
import { spendLabels } from "@/lib/plan-review";
import { Change } from "./Change";

function costs(year: ReportYear, report: Mix) {
  const { Brand, Generic, Specialty } = report.breakdown.type;
  return {
    ...year,
    gross: year.ingredient + year.fee,
    genericNet: Generic?.net ?? 0,
    brandNet: Brand?.net ?? 0,
    specialtyNet: Specialty?.net ?? 0,
  };
}


const components = [
  ["Ingredient cost", "ingredient"],
  ["Dispensing fees", "fee"],
  ["Gross drug cost", "gross"],
  ["Member payments", "memberPaid"],
  ["Plan paid before rebates", "plan"],
  ["Administration", "admin"],
  ["Rebate credits", "received"],
  ["Net plan cost", "net"],
] as const;
const sharingRows = [
  ["Deductible","deductible"],
  ["Copays","copay"],
  ["Coinsurance","coinsurance"],
] as const;
const categories = [
  [spendLabels.Generic, "genericNet"],
  [spendLabels.Brand, "brandNet"],
  ["Specialty", "specialtyNet"],
] as const;

export function FinancialReview({exact}:{exact:boolean}) {
  const { full, caption, currentLabel, priorLabel, history:{prior,current,control,audit}, mix, oldMix, sharing, oldSharing } = useReport();
  const before = {...costs(prior, oldMix),...oldSharing};
  const after = {...costs(current, mix),...sharing};
  const [pmpm, setPmpm] = useState(true);
  const rounded = !pmpm && !exact;
  const display = (n:number)=>rounded?summaryMoney(n):money(n,2);
  const totalLabel = full ? "Annual totals" : "Period totals";
  const unit = pmpm ? "PMPM" : totalLabel;
  const dollars = (year: typeof after, cents: number) => cents / 100 / (pmpm ? year.lives : 1);

  function row([name, key]: (typeof components)[number] | (typeof categories)[number] | (typeof sharingRows)[number]) {
    const base = dollars(before, before[key]);
    const actual = dollars(after, after[key]);
    return (
      <tr key={key} data-component={key}>
        <th scope="row">{name}</th>
        <td>{display(base)}</td>
        <td>{display(actual)}</td>
        <td><Change value={actual - base} format={rounded?"summary":"money"} digits={rounded?0:2} /></td>
        <td>{base ? <Change value={100 * (actual / base - 1)} format="percent" /> : "—"}</td>
      </tr>
    );
  }

  return (
    <section id="cost" aria-label="Gross to net">
      <div className="rank-heading">
        <div>
          <small>{caption} · Synthetic plan</small>
          <h2>Gross to net</h2>
        </div>
        <div className="cost-unit" role="group" aria-label="Financial reporting unit">
          <button aria-pressed={pmpm} onClick={() => setPmpm(true)}>PMPM</button>
          <button aria-pressed={!pmpm} onClick={() => setPmpm(false)}>{totalLabel}</button>
        </div>
      </div>
      <p aria-live="polite">
        {pmpm ? "Per member per month" : totalLabel} · {current.lives.toLocaleString("en-US")} eligible member-months
        in {currentLabel} · {current.users.toLocaleString("en-US")} {current.users === 1 ? "member" : "members"} with fills
      </p>
      <div className="rank-scroll">
        <table aria-label={unit + " plan and member costs"}>
          <thead><tr><th>{unit} · USD</th><th>{priorLabel}</th><th>{currentLabel}</th><th>Change</th><th>% change</th></tr></thead>
          <tbody>{components.map(row)}</tbody>
          <tbody>
            <tr><th colSpan={5}>Net plan cost by drug type</th></tr>
            {categories.map(row)}
          </tbody>
          <tbody>
            <tr><th colSpan={5}>Member payments by component</th></tr>
            {sharingRows.map(row)}
          </tbody>
        </table>
      </div>
      <p>
        Gross drug cost includes ingredient cost and dispensing fees. Subtract member payments to get plan paid.
        {control ? "There are no member payments, fees or rebates in this test. Gross and net plan costs match." : "Add the $1.75 fee per net fill and subtract rebate credits to get net plan cost."}
      </p>
      <details>
        <summary>Calculation notes{!control && !audit && " and public report"}</summary>
        <p>
          Each period uses its own eligible member-months, including members without prescriptions.
          Changes use unrounded amounts. GLP-1s are included in non-specialty brand.
          Specialty includes adalimumab. These three rows split the net total above.
          Higher member payments raise member costs even when the plan pays less.
        </p>
        {!control && !audit && <p>
          The <a href="https://nj.gov/treasury/pensions/documents/pdf/trend/shbp-pharmacy-trend-update-6.25.25.pdf#page=4"
            target="_blank" rel="noreferrer">New Jersey SHBP pharmacy trend report</a> (Optum Rx, June 2025, pp. 3–7)
          illustrates the reporting structure. Summit uses fictional terms and synthetic claims. New Jersey’s
          plan payments before rebates have a different basis from Summit’s net figures.
        </p>}
      </details>
    </section>
  );
}
