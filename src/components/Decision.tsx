import { useState } from "react";
import { netResult } from "@/lib/metric-tone";
import { compactMoney, money, summaryMoney } from "@/lib/format";
import { decision, economics, type Case } from "@/lib/studio";
import "./decision.css";

export function Decision({ annual, record, priced = false }: {
  annual: number;
  record: Pick<Case, "adoption" | "reduction" | "cost" | "progress">;
  priced?: boolean;
}) {
  const result = decision(annual, record);
  return <div className="funding-decision" aria-live="polite" data-decision="">
    <div>
      <small>Year one · {record.progress}% attainment</small>
      <h3>{result.title}</h3>
      <p>{result.rationale}</p>
    </div>
    {annual > 0 && <dl>
      <div><dt>Break-even cost ceiling</dt><dd title={money(result.limit,2)}>{summaryMoney(result.limit)}</dd></div>
      <div><dt>{result.gap ? "Cost cut needed" : "Room above cost"}</dt>
        <dd>{summaryMoney(result.gap || result.limit - record.cost)}</dd></div>
      <div><dt>Adoption needed at {record.reduction}% {priced ? "of quote savings" : "reduction"}</dt>
        <dd>{result.adoption === null ? "Infeasible" : result.adoption + "%"}</dd></div>
    </dl>}
  </div>;
}

// A preview never changes the saved plan. Keep the current assumptions in view
// even if they sit outside the illustrative grid.
export function StressTest({ annual, record, update, priced }: {
  priced: boolean;
  annual: number;
  record: Case;
  update: (patch: Partial<Case>) => void;
}) {
  const [choice, choose] = useState<{adoption:number;reduction:number}>();
  const selected = choice ?? record;
  const test = economics(annual, { ...record, adoption:selected.adoption, reduction:selected.reduction });
  const result = netResult(test.simulated);
  const axis = (...rates: number[]) => [...new Set(rates)].sort((a,b)=>a-b);
  const reductions = priced ? axis(50,75,100,record.reduction) : axis(10, 18, 25, record.reduction);
  const adoptions = priced ? axis(25,50,75,100,record.adoption) : axis(20,35,50,65,record.adoption);
  const changed = selected.adoption !== record.adoption || selected.reduction !== record.reduction;
  return <article className="scenario-grid">
    <div>
      <small>Year one · at {record.progress}% attainment</small>
      <h2>What would change the decision?</h2>
      <p>Test adoption against {priced ? "the share of quoted savings secured" : "the reduction in net cost"}. Each cell includes {summaryMoney(record.cost)} in costs. Selecting a cell previews the result.</p>
      <div aria-live="polite">
        <b>{selected.adoption}% adoption · {selected.reduction}% {priced ? "of quoted savings" : "reduction"}</b>
        <strong className={result.className}>{result.amount} · {result.label}</strong>
      </div>
      <button className="s-primary" disabled={!changed} onClick={()=>{
        update({ adoption:selected.adoption, reduction:selected.reduction });
        choose(undefined);
      }}>{changed ? "Apply to action plan" : "Current assumptions"}</button>
    </div>
    <div>
      <table aria-label="Year-one net by adoption and reduction">
        <thead>
          <tr><th scope="col" rowSpan={2}>Adoption</th><th colSpan={reductions.length} scope="colgroup">{priced ? "Share of quoted savings" : "Net cost reduction"}</th></tr>
          <tr>{reductions.map(r=><th scope="col" key={r}>{r}%</th>)}</tr>
        </thead>
        <tbody>{adoptions.map(adoption=><tr key={adoption}>
          <th scope="row">{adoption}%</th>
          {reductions.map(reduction=>{
            const value = economics(annual, {...record, adoption, reduction}).simulated;
            const cell = netResult(value);
            return <td key={reduction}><button className={cell.className}
              title={cell.summary} aria-label={adoption+"% adoption, "+reduction+(priced?"% of quoted savings, ":"% reduction, ")+cell.summary}
              aria-pressed={selected.adoption===adoption && selected.reduction===reduction}
              onClick={()=>choose({adoption, reduction})}>{compactMoney(value)}</button></td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </article>;
}
