"use client";

import {
  clientSnapshot,
  employer,
  historyFor,
} from "@/lib/employer";
import { caseKey, readCase, readSelectedPlan, steps, economics } from "@/lib/studio";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  type DemoProjectionInputs,
} from "@/lib/claims";
import { compactMoney, money } from "@/lib/format";
import { netResult } from "@/lib/metric-tone";
import { Change } from "@/components/Change";
import { summarize } from "@/lib/opportunities";
import { ClaimProof } from "@/components/ClaimProof";
import { ContractComparison } from "@/components/ContractModel";
import { Decision } from "@/components/Decision";
import { objectives, solutions, type Solution } from "@/lib/solutions";
import {
  detectOpportunityGaps,
  rankSolutionsForGaps,
} from "@/lib/solution-matching";
import "../product.css";
import {Portfolio,Shortlist} from "@/components/ReviewCharts";

type ModelFilter = "all" | "navigation" | "specialty" | "transparent";
type WorkspaceTab = "candidates" | "diligence" | "economics" | "decision";

const modelFilters: {
  id: ModelFilter;
  label: string;
  match: (solution: Solution) => boolean;
}[] = [
  { id: "all", label: "All models", match: () => true },
  {
    id: "navigation",
    label: "Navigation",
    match: (s) =>
      /navigation|experience|home pharmacy|claims-driven/i.test(
        `${s.category} ${s.model}`,
      ),
  },
  {
    id: "specialty",
    label: "Specialty",
    match: (s) =>
      /specialty/i.test(`${s.category} ${s.model} ${s.description}`),
  },
  {
    id: "transparent",
    label: "Transparent PBM",
    match: (s) => /transparent pbm/i.test(s.category),
  },
];

const gates = [
  "Driver selected",
  "Criteria loaded",
  "Catalog ranked",
  "Evidence diligence",
  "Commercial modeling",
  "Access review",
  "Decision recorded",
];

export default function Solutions() {
  const [revision, bump] = useState(0);
  const [scenario, setScenario] = useState({
    inputs: employer,
    loaded: false,
    id: "",
  });
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setScenario({
          loaded: true, inputs: readSelectedPlan(),
          id: new URLSearchParams(location.search).get("opp") || "",
        }),
      0,
    );
    const restore = () => {
      bump((v) => v + 1);
      setScenario({
        loaded: true, inputs: readSelectedPlan(),
        id: new URLSearchParams(location.search).get("opp") || "",
      });
    };
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", restore);
    };
  }, []);
  if (!scenario.loaded) return <main aria-busy="true">Loading opportunities…</main>;
  return (
    <Pipeline
      key={revision + JSON.stringify(scenario)}
      projectionInputs={scenario.inputs}
      initial={scenario.id}
    />
  );
}

function restoreReview(plan: DemoProjectionInputs, id: string) {
  const saved = readCase(plan, id, "");
  const solution = solutions.find(s => s.name === saved.candidate);
  const decision = saved.decision;
  const annual = clientSnapshot(plan).opportunities.find(o=>o.id===id)?.annual ?? 0;
  const stage = solution && decision && decision.solution === solution.name &&
    Math.round(decision.net*100) === Math.round(economics(annual,saved).net*100) &&
    [4, 5, 6, 7].includes(decision.stage) ? decision.stage : 3;
  return { saved, solution, stage, notes: saved.notes.split("\n").filter(Boolean) };
}

function Pipeline({
  projectionInputs,
  initial,
}: {
  projectionInputs: DemoProjectionInputs;
  initial: string;
}) {
  const opportunities = useMemo(
    () =>
      clientSnapshot(projectionInputs).opportunities.sort(
        (a, b) => b.value - a.value,
      ),
    [projectionInputs],
  );
  const historyMode = historyFor(projectionInputs);
  const portfolioTotals = summarize(opportunities);
  const worklist = opportunities.map(item => ({
    item, record: readCase(projectionInputs, item.id, item.owner),
  }));
  const totalNet = worklist.reduce((sum,{item,record})=>sum+Math.round(economics(item.annual,record).simulated*100),0)/100;
  const earliest = worklist.filter(x => x.record.due)
    .sort((a,b) => a.record.due.localeCompare(b.record.due))[0];
  const [opportunityId, setOpportunityId] = useState<string | null>(
    initial || null,
  );
  const [review] = useState(() => restoreReview(projectionInputs, initial));
  const { saved } = review;
  const [active, setActive] = useState<Solution | null>(() => {
    if (review.solution) return review.solution;
    const item = opportunities.find((o) => o.id === initial);
    return item
      ? (rankSolutionsForGaps(
          solutions,
          detectOpportunityGaps(item, projectionInputs),
        )[0]?.solution ?? null)
      : null;
  });
  const [query, setQuery] = useState("");
  const [modelFilter, setModelFilter] = useState<ModelFilter>("all");
  const [workspace, setWorkspace] = useState<WorkspaceTab>("candidates");
  const [savedStage, setStage] = useState(review.stage);
  const router = useRouter();
  const [adoption, setAdoption] = useState(saved.adoption);
  const [reduction, setReduction] = useState(saved.reduction);
  const [fee, setFee] = useState(saved.cost - (saved.implementation ?? Math.min(saved.cost, 20000)));
  const [implementation, setImplementation] = useState(
    saved.implementation ?? Math.min(20000, saved.cost),
  );
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<string[]>(review.notes);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice || notice.startsWith("Could not")) return;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const opportunity =
    opportunities.find((item) => item.id === opportunityId) ?? null;
  const assignment = worklist.find(x=>x.item.id === opportunity?.id)?.record;
  const annualBase = opportunity?.annual ?? 0;
  const screen = opportunity?.screen;
  const gapSignals = opportunity ? detectOpportunityGaps(opportunity, projectionInputs) : [];
  const gapMatches = rankSolutionsForGaps(solutions, gapSignals);
  const matcher = modelFilters.find(filter => filter.id === modelFilter)?.match ?? modelFilters[0].match;
  const ranked = gapMatches.filter(({ solution: s }) =>
    matcher(s) && [s.name, s.category, s.model].join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  const match = gapMatches.find(row => row.solution.id === active?.id);
  const totalCost = fee + implementation;
  const terms = { adoption, reduction, cost: totalCost, progress: assignment?.progress ?? 75 };
  const {gross, net, simulated} = economics(annualBase, terms);
  // A completed commercial review cannot carry over to changed commercial terms.
  const unchanged = assignment && assignment.adoption === adoption && assignment.reduction === reduction &&
    assignment.cost === totalCost && (assignment.implementation ?? Math.min(20000, assignment.cost)) === implementation;
  const stage = unchanged ? savedStage : Math.min(savedStage, 4);
  const modeled = netResult(net);
  const selectedResult = netResult(simulated);
  const higherAdoption = netResult(economics(annualBase, {...terms, adoption: Math.min(100, adoption + 10)}).net);

  function changeModelFilter(next: ModelFilter) {
    setModelFilter(next);
    setQuery("");
    const matcher = modelFilters.find(filter => filter.id === next)?.match ?? modelFilters[0].match;
    chooseSolution(gapMatches.find(({solution}) => matcher(solution))?.solution ?? null);
  }

  function chooseSolution(solution: Solution | null) {
    if (solution?.id !== active?.id && opportunity) {
      const stored = restoreReview(projectionInputs, opportunity.id);
      setStage(stored.solution?.id === solution?.id ? stored.stage : 3);
    }
    setActive(solution);
  }

  function saveCase(advanceTo?: number) {
    if (!opportunity) return false;
    try {
      const prev = readCase(projectionInputs, opportunity.id, opportunity.owner);
      localStorage.setItem(
        caseKey(projectionInputs, opportunity.id),
        JSON.stringify({
          ...prev,
          adoption,
          reduction,
          cost: totalCost,
          implementation,
          candidate: active?.name || prev.candidate,
          notes: [
            ...new Set(
              [...prev.notes.split("\n"), ...notes, note.trim()].filter(Boolean),
            ),
          ].join("\n"),
          stage: advanceTo ? Math.max(1, prev.stage) : prev.stage,
          decision: advanceTo && active
            ? { stage: advanceTo, solution: active.name, net, updated: new Date().toISOString() }
            : unchanged && prev.decision?.solution === active?.name && prev.decision?.net === net
              ? prev.decision : undefined,
        }),
      );
      if (!advanceTo && !unchanged) setStage(3);
      return true;
    } catch {
      setNotice("Could not save this review. Check browser storage.");
      return false;
    }
  }
  function sendToPlan() {
    if (!saveCase()) return;
    router.push("/?view=actions&driver=" + opportunity?.id);
  }
  function advance() {
    const next = Math.min(stage + 1, gates.length);
    if (!active || !saveCase(next)) return;
    setStage(next);
    setNotice(
      `${active?.name} advanced to ${
        next === 4
          ? "commercial modeling"
          : next === 5
            ? "access review"
            : next === 6 ? "decision review" : "decision recorded"
      }.`,
    );
    setWorkspace(next === 4 ? "economics" : "decision");
  }

  function addNote() {
    if (!note.trim() || !saveCase()) return;
    setNotes((current) => [note.trim(), ...current]);
    setNote("");
    setNotice("Evidence note added to the decision record.");
  }

  function openOpportunity(id: string) {
    setQuery("");
    setModelFilter("all");
    setNote("");
    window.scrollTo(0,0);
    const restored = restoreReview(projectionInputs, id);
    const stored = restored.saved;
    setAdoption(stored.adoption);
    setReduction(stored.reduction);
    setFee(stored.cost - (stored.implementation ?? Math.min(20000, stored.cost)));
    setImplementation(stored.implementation ?? Math.min(20000, stored.cost));
    setOpportunityId(id);
    history.pushState(null, "", "/solutions?opp=" + id);
    const selectedOpportunity = opportunities.find((item) => item.id === id);
    if (selectedOpportunity) {
      const [first] = rankSolutionsForGaps(
        solutions,
        detectOpportunityGaps(selectedOpportunity, projectionInputs),
      );
      setActive(restored.solution ?? first?.solution ?? null);
    }
    setWorkspace("candidates");
    setStage(restored.stage);
    setNotes(restored.notes);
    setNotice("");
  }

  return (
    <AppShell
      active="Opportunities"
      report={historyMode}
      driver={opportunity?.id}
      organizationName={projectionInputs.planName}
      contextLeft={
        <>
          <span>Opportunities</span>
          <b>/</b>
          <strong>
            {opportunity ? opportunity.code : "Solution evaluation"}
          </strong>
        </>
      }
      contextRight={
        <>
          <i className="warn" />
          Synthetic · illustrative matching
        </>
      }
    >
      <section className="beta-page">
        <header className="beta-title">
          <div>
            <span>
              {opportunity
                ? `03 / OPPORTUNITIES · ${opportunity.code}`
                : "SYNTHETIC PORTFOLIO"}
            </span>
            <h1>{opportunity ? opportunity.name : "Opportunities"}</h1>
            <p>
              {opportunity
                ? screen ? "Compare 2024 fills with a fictional net offer. Validate pricing, eligibility and adoption before committing."
                  : opportunity.annual ? "Average monthly exposure "+money(opportunity.value) : "Monitor this projected driver."
                : historyMode ? historyMode.portfolio.totalFills.toLocaleString("en-US")+" paid fills after reversals · "+historyMode.portfolio.members.toLocaleString("en-US")+
                  (historyMode.control ? " member" : " distinct members")+" · "+historyMode.portfolio.overlaps.toLocaleString("en-US")+" fills with competing quotes, counted once"
                  : "Prioritize pharmacy interventions across cost, clinical impact, and execution readiness"}
            </p>
          </div>
          <div className="beta-title-actions">
            {opportunity ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setOpportunityId(null);
                    history.pushState(null, "", "/solutions");
                  }}
                >
                  All opportunities
                </button>
                <button type="button" className="dark" disabled={!active} onClick={sendToPlan}>
                  Save to action plan
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => window.print()}>
                  Print brief
                </button>
                <Link className="button-link" href="/reports">
                  Review spend drivers
                </Link>
              </>
            )}
          </div>
        </header>

        {screen && historyMode && workspace==="candidates" &&
          <ClaimProof key={screen.id} screen={screen} control={historyMode.control}/>}
        {opportunity && workspace==="candidates" && <Shortlist
          options={ranked.map(({solution:s,capabilityScore,fit,reasons})=>({id:s.id,name:s.name,fit,score:capabilityScore,hint:reasons[0]}))}
          selected={active?.id}
          choose={id=>chooseSolution(ranked.find(row=>row.solution.id===id)?.solution??null)}
          review={()=>setWorkspace("diligence")}
        />}
        {opportunity ? (
          <div className="decision-summary">
            <div>
              <span>Selected solution</span>
              <b>{active?.name || "Choose a candidate"}</b>
              <small>Illustrative match</small>
            </div>
            <div>
              <span>Full attainment · {modeled.label}</span>
              <strong className={modeled.className}>{modeled.amount}</strong>
              <small>Modeled after program costs</small>
            </div>
            <div>
              <span>Decision owner</span>
              <b>{assignment?.owner}</b>
              <small>{assignment?.due ? "Due "+assignment.due : "Set a review date"}</small>
            </div>
            <div>
              <span>Stage</span>
              <b className="stage">
                {stage === 3
                  ? opportunity.stage
                  : stage === 4
                    ? "Commercial modeling"
                    : stage === 5
                      ? "Access review"
                      : stage === 6 ? "Ready for decision" : "Decision recorded"}
              </b>
              <small>
                {stage} of {gates.length} gates complete
              </small>
            </div>
          </div>
        ) : null}

        {opportunity ? (
          <details className="review-basis">
            <summary>Review basis and matching method</summary>
          <section
            className="gap-analysis"
            aria-label="Opportunity gap analysis"
          >
            <header>
              <div>
                <span>REVIEW BASIS</span>
                <h2>Basis for review</h2>
              </div>
              {!historyMode && <b>{gapSignals.length} material gaps</b>}
            </header>
            <div>
              {historyMode ? (
                <article>
                  <span>2024 · Annual price comparison</span>
                  <strong>{money(annualBase,2)}</strong>
                  <small>Potential before program costs at full adoption. The largest eligible discount wins each fill.</small>
                  <button onClick={()=>{setWorkspace("candidates");window.scrollTo(0,0)}}>Trace to priced claims →</button>
                </article>
              ) : (
                gapSignals.map((gap) => (
                  <article key={gap.id}>
                    <span>{gap.label}</span>
                    <strong>{typeof gap.difference === "number"
                      ? <Change value={gap.difference} format="points" />
                      : gap.difference}</strong>
                    <small>{gap.observed}</small>
                    <i>Target: {gap.target}</i>
                  </article>
                ))
              )}
              <article className="match-method">
                <span>Matching method</span>
                <strong>60% objectives + 40% tag match</strong>
                <small>
                  Objective fit averages selected demo ratings out of five. Each criterion gives 50 points for
                  the main keyword and up to 50 for supporting keywords in catalog text. Tag match averages those points.
                </small>
                <i>Illustrative screen only. Request evidence and pricing from each vendor.</i>
              </article>
            </div>
          </section>
          </details>
        ) : null}

        {!opportunity ? (
          <section className="portfolio-pipeline">
            <Portfolio items={opportunities} open={openOpportunity} priced={!!historyMode}/>
            <div className="portfolio-overview">
              <article>
                <span>{historyMode ? "Monthly gross potential" : "Monthly exposure"}</span>
                <strong>{money(portfolioTotals.identifiedValue)}</strong>
                <small>
                  Across {opportunities.filter(o=>o.annual>0).length} {historyMode ? "priced alternatives" : "positive drivers"}
                </small>
              </article>
              <article>
                <span>{historyMode ? "Annual gross potential" : "Annualized exposure"}</span>
                <strong>{historyMode ? money(portfolioTotals.annualExposure,2) : compactMoney(portfolioTotals.annualExposure)}</strong>
                <small>{historyMode ? "Before adoption and costs" : "Positive changes only"}</small>
              </article>
              <article>
                <span>In client review or later</span>
                <strong>{worklist.filter(x=>x.record.stage>0).length}</strong>
                <small>Saved action plans</small>
              </article>
              <article>
                {historyMode ? <>
                  <span>Modeled year-one net</span>
                  <strong className={netResult(totalNet).className}>{money(totalNet,2)}</strong>
                  <small>Saved assumptions · all program costs</small>
                </> : <>
                <span>Next deadline</span>
                <strong>{earliest?.record.due || "Unset"}</strong>
                <small>{earliest?.item.driver || "No deadline"}</small></>}
              </article>
            </div>

            <div className="opportunity-list">
              <header>
                <div>
                  <span>REVIEWS AND MONITORING</span>
                  <h2>Ranked by {historyMode ? "annual gross potential" : "monthly exposure"}</h2>
                </div>
                <span>Highest first</span>
              </header>
              {worklist.map(({item,record}, index) => (
                <button
                  className="opportunity-row"
                  key={item.id}
                  type="button"
                  onClick={() => openOpportunity(item.id)}
                >
                  <i>{String(index + 1).padStart(2, "0")}</i>
                  <div>
                    <b>{item.name}</b>
                    <span>
                      {item.screen ? item.screen.fills.toLocaleString("en-US")+" fills · "+item.screen.members.toLocaleString("en-US")+" "+(item.screen.members===1?"member":"members") : item.driver+" · "+item.code}
                    </span>
                  </div>
                  <strong>{money(item.screen ? item.annual : item.value)}</strong>
                  <span>{record.owner || "Unassigned"}</span>
                  <em>{record.stage ? steps[record.stage] : item.stage}</em>
                  <small>{record.due || "Unset"}</small>
                  <u>Open →</u>
                </button>
              ))}
            </div>
            {historyMode && <ContractComparison report={historyMode}/>}
          </section>
        ) : null}

        {opportunity ? (
          <>
            <nav
              className="workspace-tabs"
              aria-label="Decision workspace views"
            >
              {(
                [
                  ["candidates", "Candidates"],
                  ["diligence", "Diligence"],
                  ["economics", "Economics"],
                  ["decision", "Decision"],
                ] as [WorkspaceTab, string][]
              ).map(([id, label], index) => (
                <button
                  key={id}
                  type="button"
                  className={workspace === id ? "active" : undefined}
                  onClick={() => setWorkspace(id)}
                >
                  <i>{String(index + 1).padStart(2, "0")}</i>
                  <span>{label}</span>
                  {id === "diligence" && notes.length > 0 ? (
                    <b>{notes.length}</b>
                  ) : null}
                </button>
              ))}
            </nav>

            {workspace === "candidates" ? (
              <div className="candidate-workspace">
                <section className="beta-panel market">
                  <header>
                    <div>
                      <span>CANDIDATE SOLUTIONS · {ranked.length} RESULTS</span>
                      <h2>Gap-matched shortlist</h2>
                    </div>
                    <label>
                      <span>⌕</span>
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search solutions"
                        aria-label="Search solutions"
                      />
                    </label>
                  </header>
                  <div className="market-controls">
                    {modelFilters.map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        className={
                          modelFilter === filter.id ? "active" : undefined
                        }
                        aria-pressed={modelFilter === filter.id}
                        onClick={() => changeModelFilter(filter.id)}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                  {ranked.length ? (
                    <div className="candidate-grid">
                      {ranked.map(({ solution:s, capabilityScore, fit, reasons }) => (
                        <button
                          key={s.id}
                          type="button"
                          className={
                            active?.id === s.id
                              ? "candidate-card active"
                              : "candidate-card"
                          }
                          onClick={() => chooseSolution(s)}
                          aria-pressed={active?.id === s.id}
                        >
                          <div className="card-top">
                            <span>{s.category}</span>
                            <i>{active?.id === s.id ? "Selected" : "Review"}</i>
                          </div>
                          <h3>{s.name}</h3>
                          <p>{s.model}</p>
                          <div className="card-score">
                            <div>
                              <strong>{fit}</strong>
                              <span>Gap fit</span>
                            </div>
                            <i>
                              <em style={{ width: `${fit}%` }} />
                            </i>
                          </div>
                          {reasons[0] ? (
                            <p className="match-reason">{reasons[0]}</p>
                          ) : null}
                          <footer>
                            <span>
                              Tag match {capabilityScore}/100
                            </span>
                            <b>{s.implementation} setup</b>
                            <em>→</em>
                          </footer>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="candidate-empty">
                      <b>No matching candidates</b>
                      <span>
                        Clear the search or choose another solution model.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery("");
                          changeModelFilter("all");
                        }}
                      >
                        Reset filters
                      </button>
                    </div>
                  )}
                </section>
                <div className="selected-candidate">
                  <span>Selected candidate</span>
                  <b>{active?.name}</b>
                  <button
                    type="button"
                    onClick={() => setWorkspace("diligence")}
                  >
                    Open diligence →
                  </button>
                </div>
              </div>
            ) : null}

            {workspace === "diligence" ? (
              <aside className="beta-panel diligence standalone">
                {active ? (
                  <>
                    <header>
                      <div>
                        <span>ILLUSTRATIVE PROFILE</span>
                        <h2>{active.name}</h2>
                      </div>
                      <a href={active.url} target="_blank" rel="noreferrer">Vendor site ↗</a>
                    </header>
                    <div className="diligence-status">
                      <span>Assessment status</span>
                      <b>{stage === 3 ? "Evidence review" : "In diligence"}</b>
                      <small>Unverified · request supporting documents</small>
                    </div>
                    <section>
                      <span>Potential role</span>
                      <p>{active.bestFor}</p>
                    </section>
                    <section>
                      <span>Questions to verify</span>
                      {active.considerations.map((f) => (
                        <p className="fact" key={f}>
                          <i /> {f}
                        </p>
                      ))}
                      <span>Review notes · shared across this driver</span>
                      {notes.map((item, index) => (
                        <p className="fact user" key={`${item}-${index}`}>
                          <i /> {item}
                        </p>
                      ))}
                    </section>
                    <div className="weighted">
                      <span>Illustrative fit · {match?.fit}/100</span>
                      {match && [
                        ["Objective average (60%)", match.objectiveScore],
                        ["Tag match (40%)", match.capabilityScore],
                        ...match.objectives.map(id => [objectives.find(x=>x.id===id)?.label, active.scores[id]*20]),
                      ].map(([label,score]) => (
                        <div key={label}>
                          <b>{label}</b><small>{score}</small>
                          <i><em style={{width: score+"%"}}/></i>
                        </div>
                      ))}
                    </div>
                    <div className="evidence-entry">
                      <input
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Add an evidence note…"
                        aria-label="Evidence note"
                        onKeyDown={(event) => {
                          if (event.key === "Enter") addNote();
                        }}
                      />
                      <button type="button" onClick={addNote}>
                        Add
                      </button>
                    </div>
                    <div className="diligence-actions">
                      <button
                        type="button"
                        className="primary-action"
                        disabled={stage >= gates.length || !active}
                        onClick={advance}
                      >
                        {stage >= gates.length ? "Decision recorded" : stage === 6 ? "Record decision" : "Advance stage"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!saveCase()) return;
                          setNotice(
                            "Candidate saved to the client action plan.",
                          );
                        }}
                      >
                        Shortlist
                      </button>
                    </div>
                  </>
                ) : null}
              </aside>
            ) : null}

            {(workspace === "economics" || workspace === "decision") &&
              <Decision annual={annualBase} record={terms} priced={!!screen}/>}
            {workspace === "economics" ? (
              <section className="beta-panel scenario standalone">
                <header>
                  <div>
                    <span>SCENARIO ECONOMICS</span>
                    <h2>Year-one intervention case</h2>
                  </div>
                  <span>
                    {screen ? money(annualBase,2)+" potential × adoption × share of quoted savings, less costs." : "Exposure × adoption × reduction, less costs."}
                  </span>
                </header>
                <div className="scenario-body">
                  <div className="assumptions">
                    <label>
                      <span>Eligible adoption</span>
                      <b>{adoption}%</b>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={adoption}
                        onChange={(e) => setAdoption(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      <span>{screen ? "Share of quoted savings" : "Net cost reduction"}</span>
                      <b>{reduction}%</b>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={reduction}
                        onChange={(e) => setReduction(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      <span>Annual vendor fee</span>
                      <b>{money(fee)}</b>
                      <input
                        type="number" min={0} step="0.01"
                        value={fee}
                        onChange={(e) =>
                          setFee(Math.max(0, Number(e.target.value)))
                        }
                      />
                    </label>
                    <label>
                      <span>Implementation cost</span>
                      <b>{money(implementation)}</b>
                      <input
                        type="number" min={0} step="0.01"
                        value={implementation}
                        onChange={(e) =>
                          setImplementation(Math.max(0, Number(e.target.value)))
                        }
                      />
                    </label>
                  </div>
                  <div className="scenario-results">
                    {[selectedResult, modeled, higherAdoption].map((result, i) => (
                      <div key={i} className={i === 1 ? "base" : undefined}>
                        <span>{["Selected", "Full", "Higher adoption"][i]} · {result.label}</span>
                        <strong className={result.className}>{result.amount}</strong>
                        <small>
                          {[terms.progress+"% attainment", "100% attainment", Math.min(100,adoption+10)+"% adoption at full attainment"][i]}
                        </small>
                      </div>
                    ))}
                    <footer>
                      <span>Gross savings</span>
                      <b>{money(gross,2)}</b>
                      <span>Total cost</span>
                      <b>{money(totalCost)}</b>
                    </footer>
                  </div>
                </div>
              </section>
            ) : null}

            {workspace === "decision" ? (
              <section className="beta-panel pipeline standalone">
                <header>
                  <div>
                    <span>DECISION RECORD</span>
                    <h2>Evaluation gates</h2>
                  </div>
                  <span>
                    {stage} of {gates.length} complete
                  </span>
                </header>
                <div className="gates">
                  {gates.map((g, i) => (
                    <div
                      className={
                        i < stage
                          ? "complete"
                          : i === stage
                            ? "current"
                            : undefined
                      }
                      key={g}
                    >
                      <i>{i < stage ? "✓" : i + 1}</i>
                      <b>{g}</b>
                      <span>
                        {i < stage
                          ? "Complete"
                          : i === stage
                            ? "In progress"
                            : "Not started"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        {notice ? (
          <div className="beta-toast" role="status">
            <b>{notice.startsWith("Could not") ? "Save failed" : "Decision record updated"}</b>
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ) : null}
      </section>
    </AppShell>
  );
}
