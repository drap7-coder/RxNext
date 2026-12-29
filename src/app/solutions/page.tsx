"use client";

import {
  restoreEmployer,
  clientSnapshot,
  employer,
  historical,
  annualDelta,
  type Group,
} from "@/lib/employer";
import { caseKey, readCase, projectionKey } from "@/lib/studio";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  sanitizeProjectionInputs,
  type DemoProjectionInputs,
} from "@/lib/claims";
import { compactMoney, money } from "@/lib/format";
import { metricTone, toneClass } from "@/lib/metric-tone";
import { summarize } from "@/lib/opportunities";
import { solutions, type Solution } from "@/lib/solutions";
import {
  detectOpportunityGaps,
  rankSolutionsForGaps,
} from "@/lib/solution-matching";
import "../product.css";
import {Portfolio,Shortlist} from "@/components/ReviewCharts";

const weights = [
  { key: "economic", label: "Economic impact", weight: 30 },
  { key: "clinical", label: "Clinical fit", weight: 20 },
  { key: "experience", label: "Member experience", weight: 15 },
  { key: "implementation", label: "Implementation", weight: 15 },
  { key: "data", label: "Data readiness", weight: 10 },
  { key: "contract", label: "Contract transparency", weight: 10 },
];

const evidence: Record<
  string,
  { score: number; confidence: string; reviewed: string; facts: string[] }
> = {
  waltz: {
    score: 86,
    confidence: "Medium-high",
    reviewed: "Oct 18, 2026",
    facts: [
      "Specialty routing capability documented",
      "Marketplace model aligns to channel intervention",
      "Commercial terms require validation",
    ],
  },
  levrx: {
    score: 82,
    confidence: "Medium",
    reviewed: "Oct 16, 2026",
    facts: [
      "Strong member navigation fit",
      "Works alongside incumbent PBM",
      "Savings attribution requires diligence",
    ],
  },
  scripta: {
    score: 79,
    confidence: "Medium-high",
    reviewed: "Oct 17, 2026",
    facts: [
      "Claims-driven savings identification",
      "Lower implementation burden",
      "Limited specialty orchestration",
    ],
  },
};

const defaults = {
  score: 74,
  confidence: "Preliminary",
  reviewed: "Oct 14, 2026",
  facts: [
    "Public product information reviewed",
    "Economic assumptions not yet validated",
    "RFI evidence required",
  ],
};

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
  "Problem validated",
  "Requirements set",
  "Market screened",
  "Evidence diligence",
  "Commercial modeling",
  "Clinical approval",
  "Decision recorded",
];

function readProjectionInputs(): DemoProjectionInputs {
  try {
    const raw = localStorage.getItem(projectionKey);
    return raw
      ? restoreEmployer(sanitizeProjectionInputs(JSON.parse(raw) as DemoProjectionInputs))
      : employer;
  } catch {
    return employer;
  }
}

export default function Solutions() {
  const [revision, bump] = useState(0);
  const [scenario, setScenario] = useState({
    inputs: employer,
    id: "",
  });
  useEffect(() => {
    const timer = setTimeout(
      () =>
        setScenario({
          inputs: readProjectionInputs(),
          id: new URLSearchParams(location.search).get("opp") || "",
        }),
      0,
    );
    const restore = () => {
      bump((v) => v + 1);
      setScenario({
        inputs: readProjectionInputs(),
        id: new URLSearchParams(location.search).get("opp") || "",
      });
    };
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", restore);
    };
  }, []);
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
  const stage = solution && decision && decision.solution === solution.name &&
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
  const historyMode = historical(projectionInputs);
  const portfolioTotals = summarize(opportunities);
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
        ).sort((a, b) => b.fit - a.fit)[0]?.solution ?? null)
      : null;
  });
  const [query, setQuery] = useState("");
  const [modelFilter, setModelFilter] = useState<ModelFilter>("all");
  const [workspace, setWorkspace] = useState<WorkspaceTab>("candidates");
  const [stage, setStage] = useState(review.stage);
  const router = useRouter();
  const [adoption, setAdoption] = useState(saved.adoption);
  const [reduction, setReduction] = useState(saved.reduction);
  const [fee, setFee] = useState(Math.max(0, saved.cost - 20000));
  const [implementation, setImplementation] = useState(
    Math.min(20000, saved.cost),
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
  const assignment = opportunity ? readCase(projectionInputs, opportunity.id, opportunity.owner) : null;
  const annualBase = opportunity?.annual ?? 3440000;
  const gapSignals = useMemo(
    () =>
      opportunity ? detectOpportunityGaps(opportunity, projectionInputs) : [],
    [opportunity, projectionInputs],
  );
  const gapMatches = useMemo(
    () => rankSolutionsForGaps(solutions, gapSignals),
    [gapSignals],
  );
  const matchById = useMemo(
    () => new Map(gapMatches.map((match) => [match.solution.id, match])),
    [gapMatches],
  );

  const ranked = useMemo(() => {
    const matcher =
      modelFilters.find((filter) => filter.id === modelFilter)?.match ??
      modelFilters[0].match;
    return solutions
      .map((s) => ({
        s,
        e: evidence[s.id] ?? defaults,
        fit: matchById.get(s.id)?.fit ?? (evidence[s.id] ?? defaults).score,
        reasons: matchById.get(s.id)?.reasons ?? [],
      }))
      .filter(
        (x) =>
          matcher(x.s) &&
          (!query ||
            `${x.s.name} ${x.s.category} ${x.s.model}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      )
      .sort((a, b) => b.fit - a.fit || b.e.score - a.e.score);
  }, [query, modelFilter, matchById]);

  const gross = annualBase * (adoption / 100) * (reduction / 100);
  const totalCost = fee + implementation;
  const net = gross - totalCost;
  const low = Math.round(gross * 0.68 - totalCost);
  const high = Math.round(gross * 1.31 - totalCost);
  const activeEvidence = active ? (evidence[active.id] ?? defaults) : defaults;

  function changeModelFilter(next: ModelFilter) {
    setModelFilter(next);
    const matcher =
      modelFilters.find((filter) => filter.id === next)?.match ??
      modelFilters[0].match;
    const first = solutions
      .map((s) => ({
        s,
        e: evidence[s.id] ?? defaults,
        fit: matchById.get(s.id)?.fit ?? (evidence[s.id] ?? defaults).score,
      }))
      .filter((x) => matcher(x.s))
      .sort((a, b) => b.fit - a.fit || b.e.score - a.e.score)[0];
    chooseSolution(first?.s ?? null);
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
          candidate: active?.name || prev.candidate,
          notes: [
            ...new Set(
              [...prev.notes.split("\n"), ...notes, note.trim()].filter(Boolean),
            ),
          ].join("\n"),
          stage: advanceTo ? Math.max(1, prev.stage) : prev.stage,
          decision: advanceTo && active
            ? { stage: advanceTo, solution: active.name, net, updated: new Date().toISOString() }
            : prev.decision?.solution === active?.name ? prev.decision : undefined,
        }),
      );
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
            ? "clinical approval"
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
    setFee(Math.max(0, stored.cost - 20000));
    setImplementation(Math.min(20000, stored.cost));
    setNote("");
    setModelFilter("all");
    setQuery("");
    setOpportunityId(id);
    history.pushState(null, "", "/solutions?opp=" + id);
    const selectedOpportunity = opportunities.find((item) => item.id === id);
    if (selectedOpportunity) {
      const [first] = rankSolutionsForGaps(
        solutions,
        detectOpportunityGaps(selectedOpportunity, projectionInputs),
      ).sort(
        (a, b) =>
          b.fit - a.fit ||
          (evidence[b.solution.id] ?? defaults).score -
            (evidence[a.solution.id] ?? defaults).score,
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
          Synthetic · illustrative vendor evidence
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
                ? `Compare interventions against the ${money(opportunity.value)} monthly exposure`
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

        {opportunity && workspace==="candidates" && <Shortlist
          options={ranked.map(({s,e,fit,reasons})=>({id:s.id,name:s.name,fit,score:e.score,hint:reasons[0]||e.facts[0]}))}
          selected={active?.id}
          choose={id=>chooseSolution(ranked.find(row=>row.s.id===id)?.s??null)}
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
              <span>Modeled year-one net</span>
              <strong>{money(net)}</strong>
              <small>After program costs</small>
            </div>
            <div>
              <span>Decision owner</span>
              <b>{assignment?.owner}</b>
              <small>Due {assignment?.due}</small>
            </div>
            <div>
              <span>Stage</span>
              <b className="stage">
                {stage === 3
                  ? opportunity.stage
                  : stage === 4
                    ? "Commercial modeling"
                    : stage === 5
                      ? "Clinical approval"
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
            <summary>Evidence and matching method</summary>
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
                  <span>2024 vs 2023</span>
                  <strong>
                    {money(annualDelta(opportunity.id as Group), 2)}
                  </strong>
                  <small>
                    {opportunity.id === "rebate"
                      ? "Increase in outstanding earned credits"
                      : "Annual net change after earned credits, before shortfalls"}
                  </small>
                  <Link href={"/reports?driver=" + opportunity.id + "#ledger"}>
                    Trace to transactions →
                  </Link>
                </article>
              ) : (
                gapSignals.map((gap) => (
                  <article key={gap.id}>
                    <span>{gap.label}</span>
                    <strong>{gap.difference}</strong>
                    <small>{gap.observed}</small>
                    <i>Target: {gap.target}</i>
                  </article>
                ))
              )}
              <article className="match-method">
                <span>Matching method</span>
                <strong>Gap → capability → fit</strong>
                <small>
                  Candidate ranking uses illustrative capability tags. Verify
                  vendor evidence independently.
                </small>
                <i>Illustrative recommendation logic</i>
              </article>
            </div>
          </section>
          </details>
        ) : null}

        {!opportunity ? (
          <section className="portfolio-pipeline">
            <Portfolio items={opportunities} open={openOpportunity}/>
            <div className="portfolio-overview">
              <article>
                <span>Monthly exposure</span>
                <strong>{money(portfolioTotals.identifiedValue)}</strong>
                <small>
                  Across {opportunities.length} active opportunit
                  {opportunities.length === 1 ? "y" : "ies"}
                </small>
              </article>
              <article>
                <span>Annualized exposure</span>
                <strong>{compactMoney(portfolioTotals.annualExposure)}</strong>
                <small>Positive changes only</small>
              </article>
              <article>
                <span>In decision</span>
                <strong>{portfolioTotals.inDecision}</strong>
                <small>Illustrative workflow</small>
              </article>
              <article>
                <span>Next deadline</span>
                <strong>{portfolioTotals.nextDeadline}</strong>
                <small>{portfolioTotals.nextDeadlineLabel}</small>
              </article>
            </div>

            <div className="opportunity-list">
              <header>
                <div>
                  <span>ACTIVE OPPORTUNITIES</span>
                  <h2>Ranked by monthly exposure</h2>
                </div>
                <span>Highest first</span>
              </header>
              {opportunities.map((item, index) => (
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
                      {item.driver} · {item.code}
                    </span>
                  </div>
                  <strong>{money(item.value)}</strong>
                  <span>{item.owner}</span>
                  <em>{item.stage}</em>
                  <small>
                    {historyMode
                      ? "Synthetic"
                      : item.confidence + "% confidence"}
                  </small>
                  <u>Open →</u>
                </button>
              ))}
            </div>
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
                      {ranked.map(({ s, e, fit, reasons }) => (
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
                              <i /> {e.confidence}
                            </span>
                            <b>Updated {e.reviewed.replace(", 2026", "")}</b>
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
                        <span>SOLUTION OBJECT</span>
                        <h2>{active.name}</h2>
                      </div>
                      <button type="button" aria-label="More solution actions">
                        •••
                      </button>
                    </header>
                    <div className="diligence-status">
                      <span>Assessment status</span>
                      <b>{stage === 3 ? "Evidence review" : "In diligence"}</b>
                      <small>Last reviewed {activeEvidence.reviewed}</small>
                    </div>
                    <section>
                      <span>Potential role</span>
                      <p>{active.bestFor}</p>
                    </section>
                    <section>
                      <span>Evidence on file</span>
                      {activeEvidence.facts.map((f) => (
                        <p className="fact" key={f}>
                          <i /> {f}
                        </p>
                      ))}
                      {notes.map((item, index) => (
                        <p className="fact user" key={`${item}-${index}`}>
                          <i /> {item}
                        </p>
                      ))}
                    </section>
                    <div className="weighted">
                      <span>Weighted assessment</span>
                      {weights.map((w) => (
                        <div key={w.key}>
                          <b>{w.label}</b>
                          <small>{w.weight}%</small>
                          <i>
                            <em
                              style={{
                                width: `${Math.max(54, activeEvidence.score - (w.weight % 13))}%`,
                              }}
                            />
                          </i>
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

            {workspace === "economics" ? (
              <section className="beta-panel scenario standalone">
                <header>
                  <div>
                    <span>SCENARIO ECONOMICS</span>
                    <h2>Year-one intervention case</h2>
                  </div>
                  <span>
                    Illustrative gross savings × 0.68 / 1.00 / 1.31, less costs
                  </span>
                </header>
                <div className="scenario-body">
                  <div className="assumptions">
                    <label>
                      <span>Eligible adoption</span>
                      <b>{adoption}%</b>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        value={adoption}
                        onChange={(e) => setAdoption(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      <span>Net cost reduction</span>
                      <b>{reduction}%</b>
                      <input
                        type="range"
                        min={5}
                        max={35}
                        value={reduction}
                        onChange={(e) => setReduction(Number(e.target.value))}
                      />
                    </label>
                    <label>
                      <span>Annual vendor fee</span>
                      <b>{money(fee)}</b>
                      <input
                        type="number"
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
                        type="number"
                        value={implementation}
                        onChange={(e) =>
                          setImplementation(Math.max(0, Number(e.target.value)))
                        }
                      />
                    </label>
                  </div>
                  <div className="scenario-results">
                    <div>
                      <span>Low</span>
                      <strong
                        className={toneClass(
                          metricTone(low, { higherIsWorse: false }),
                        )}
                      >
                        {money(low)}
                      </strong>
                      <small>Net year-one value</small>
                    </div>
                    <div className="base">
                      <span>Base</span>
                      <strong
                        className={toneClass(
                          metricTone(Math.round(net), { higherIsWorse: false }),
                        )}
                      >
                        {money(Math.round(net))}
                      </strong>
                      <small>
                        {totalCost === 0
                          ? "No modeled cost"
                          : net > 0
                            ? `${(net / totalCost).toFixed(1)}× return on investment`
                            : "Negative year-one value"}
                      </small>
                    </div>
                    <div>
                      <span>High</span>
                      <strong
                        className={toneClass(
                          metricTone(high, { higherIsWorse: false }),
                        )}
                      >
                        {money(high)}
                      </strong>
                      <small>Net year-one value</small>
                    </div>
                    <footer>
                      <span>Gross savings</span>
                      <b>{money(Math.round(gross))}</b>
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
