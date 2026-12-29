"use client";
import { useState, useEffect, useMemo } from "react";
import {
  sanitizeProjectionInputs,
  type DemoProjectionInputs,
} from "@/lib/claims";
import { money, compactMoney as compact } from "@/lib/format";
import {
  caseKey,
  clients,
  economics,
  projectionKey,
  readCase,
  recommendations,
  steps,
  type Case,
} from "@/lib/studio";
import "./studio.css";
import {DriverMonths,Roadmap,Sensitivity} from "@/components/ReviewCharts";
import type {Group} from "@/lib/employer";
import { DriverGraphic, Flow } from "@/components/DriverGraphic";
import { direction, roundedChange } from "@/lib/format";
import { signedPercent } from "@/lib/metric-tone";
import { TrendChart } from "@/components/TrendChart";
import { WorkspaceNav } from "@/components/WorkspaceNav";
import { restoreEmployer, historical, clientSnapshot, current as latest } from "@/lib/employer";
import { population } from "@/lib/claims/synthetic.mjs";
import { historicalReviews } from "@/lib/studio";

const views = ["Overview", "Actions", "Outcomes", "Brief", "Pilot"];
function Rings({ value }: { value: number }) {
  return (
    <svg
      viewBox="0 0 200 200"
      width="210"
      aria-label={value + " percent of modeled gross savings"}
      role="img"
    >
      {[80, 61, 42].map((r, i) => (
        <g key={r}>
          <circle
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke="#e7edf7"
            strokeWidth="11"
          />
          <circle
            cx="100"
            cy="100"
            r={r}
            fill="none"
            stroke={["#2659dc", "#6a61e6", "#00aca6"][i]}
            strokeWidth="11"
            pathLength="100"
            strokeDasharray={Math.min(100, (value * (i + 1)) / 3) + " 100"}
            strokeLinecap="round"
            transform="rotate(-90 100 100)"
          />
        </g>
      ))}
      <text x="100" y="107" textAnchor="middle" fontSize="22" fontWeight="700">
        {value}%
      </text>
    </svg>
  );
}
export default function Studio() {
  const [plan, setPlan] = useState(clients[0]);
  const [view, setView] = useState("Overview");
  const [selected, setSelected] = useState("");
  const [records, setRecords] = useState<Record<string, Case>>({});
  const [slide, setSlide] = useState(-1);
  const [prompt, setPrompt] = useState("");
  const [asked, setAsked] = useState("");
  const [count, setCount] = useState(0);
  const [answer, setAnswer] = useState("");
  const [notes, setNotes] = useState(false);
  const [message, setMessage] = useState("");
  const historyMode = historical(plan);
  const data = useMemo(() => clientSnapshot(plan), [plan]);
  const drivers = [...data.drivers].sort(
    (a, b) => Math.abs(b.dollars) - Math.abs(a.dollars),
  );
  const d = drivers.find((x) => x.id === selected) || drivers[0];
  const opportunity = data.opportunities.find((o) => o.id === d.id)!;
  const annual = opportunity.annual;
  const current = records[d.id] || {
    owner: d.owner,
    stage: 0,
    due: "2027-02-15",
    candidate: "Pending diligence",
    cost: 85000,
    reduction: 18,
    adoption: 35,
    progress: 75,
    notes: "",
  };
  const { net, gross, simulated } = economics(annual, current);
  const [title, next, measure] = (
    historyMode ? historicalReviews : recommendations
  )[d.id];
  const delta = data.delta;
  const balance = data.balance;
  const values = [...drivers.map((x) => x.dollars), balance];
  const focus = drivers.indexOf(d);
  const share = delta ? Math.round((d.dollars / delta) * 100) : 0;
  function load(p: DemoProjectionInputs) {
    setPlan(p);
    const snapshot = clientSnapshot(p);
    setRecords(
      Object.fromEntries(
        Object.entries(recommendations).map(([id]) => [
          id,
          readCase(p, id, snapshot.drivers.find((x) => x.id === id)!.owner),
        ]),
      ),
    );
    setAnswer("");
    setSelected("");
    setMessage("");
  }
  useEffect(() => {
    const t = setTimeout(() => {
      let p = clients[0];
      try {
        const saved = localStorage.getItem(projectionKey);
        if (saved) p = restoreEmployer(sanitizeProjectionInputs(JSON.parse(saved)));
      } catch {}
      load(p);
      const q = new URLSearchParams(location.search);
      setSelected(q.get("driver") || "");
      setView(views.find((v) => v.toLowerCase() === q.get("view")) || views[0]);
      if (q.has("present")) setSlide(0);
    }, 0);
    function restore() {
      setAnswer("");
      setPrompt("");
      const q = new URLSearchParams(location.search);
      setSelected(q.get("driver") || "");
      setView(views.find((v) => v.toLowerCase() === q.get("view")) || views[0]);
      setSlide(q.has("present") ? 0 : -1);
    }
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(t);
      window.removeEventListener("popstate", restore);
    };
    // Initial hydration reads the browser's saved fictional scenario.
  }, []);
  function update(patch: Partial<Case>) {
    const newCase = { ...current, ...patch };
    setRecords({ ...records, [d.id]: newCase });
    localStorage.setItem(caseKey(plan, d.id), JSON.stringify(newCase));
    setMessage("Saved in this browser");
  }
  function go(v: string, id = d.id) {
    setSelected(id);
    setView(v);
    setAnswer("");
    setPrompt("");
    setMessage("");
    setSlide(-1);
    history.pushState(null, "", "/?view=" + v.toLowerCase() + "&driver=" + id);
    window.scrollTo(0, 0);
  }
  function switchPlan(p: DemoProjectionInputs) {
    localStorage.setItem(projectionKey, JSON.stringify(p));
    load(p);
    go("Overview", "");
  }
  function reset() {
    if (
      !confirm(
        "Clear this scenario’s local action plans and return to the first demo client?",
      )
    )
      return;
    drivers.forEach((x) => localStorage.removeItem(caseKey(plan, x.id)));
    switchPlan(clients[0]);
  }
  const annualChange = money(delta * 12);
  const finding = historyMode
    ? d.name +
      " " +
      (d.dollars < 0 ? "offset " : "contributed ") +
      Math.abs(share) +
      "% of the annual increase (" +
      compact(d.dollars * 12) +
      ")."
    : d.name +
      " accounts for " +
      share +
      "% of the modeled monthly change (" +
      compact(d.dollars) +
      ").";
  const businessCase = annual
    ? money(annual) +
      " annual exposure × " +
      current.adoption +
      "% adoption × " +
      current.reduction +
      "% reduction − " +
      money(current.cost) +
      " cost = " +
      money(net) +
      " net in year one."
    : "No adverse variance to offset. Continue monitoring.";
  const questions = [
    "What changed?",
    "What could we save?",
    "What should we validate?",
  ];
  function ask(q: string) {
    if (!q.trim()) return;
    setAsked(q.trim());
    setCount((n) => n + 1);
    setPrompt("");
    requestAnimationFrame(() =>
      document
        .getElementById("guided-result")
        ?.scrollIntoView({ block: "nearest" }),
    );
    setAnswer(
      /valid|risk|next|action|check/i.test(q)
        ? next + " " + measure
        : /sav|net|return|roi|cost/i.test(q)
          ? businessCase
          : /chang|trend|driver|spend|why|pressure/i.test(q)
            ? finding +
              (historyMode
                ? " In 2024 versus 2023, total net plan cost rose by " +
                  money(delta * 12, 2) +
                  ". Share of change = " +
                  money(d.dollars * 12, 2) +
                  " ÷ " +
                  money(delta * 12, 2) +
                  " ≈ " +
                  share +
                  "%."
                : " Total annual change is " + annualChange + ".")
            : "Try asking about spend, potential savings or validation for the selected driver.",
    );
  }
  const internal = view === "Pilot";
  const slides = [
    [
      internal ? "Consulting strategy" : plan.planName,
      internal ? "A repeatable review for every client" : d.name,
      internal ? "Trace a cost change, compare interventions and agree on an accountable next step." : finding,
      "Start with the client question. Where should the benefits team focus its next hour?",
    ],
    [
      historyMode ? "2024 versus 2023 · net plan cost" : "Plan outlook",
      roundedChange(delta * 12) + " annual change",
      finding,
      historyMode
        ? "Net cost is plan payments plus administration less received rebates. Offsetting declines appear as negative values."
        : "The projection applies the plan trend to annual spend. Select Analytics after the walkthrough to trace the underlying events.",
    ],
    [
      "Client recommendation",
      title,
      next,
      "Ask the clinical and financial leads what evidence would change this recommendation.",
    ],
    [
      "Year-one economics",
      annual
        ? money(net) + " modeled net value"
        : "Monitor the favorable trend",
      businessCase + " At " + current.progress + "% attainment, simulated net is " + money(simulated) + ".",
      "Show how adoption, pricing and program costs affect the decision. This is an estimate, not a guarantee.",
    ],
    [
      "Accountability",
      current.owner + " · " + steps[current.stage],
      measure + " Next review " + current.due + ".",
      "Explain the action plan’s outcomes tab. Client savings require a validated baseline and measured experience.",
    ],
    internal ? [
      "Internal decision",
      "Sponsor a 90-day pilot",
      "Assign a consulting lead, a pharmacy analyst and a data governance reviewer. Test two fictional cases before requesting access to approved data.",
      "Ask for sponsorship, a named owner and a date to review results. Leave the pilot scorecard on screen.",
    ] : [
      "Client decision", title,
      "Ask " + current.owner + " to review " + (current.candidate === "Pending diligence" ? d.name : current.candidate) + " by " + current.due + ".",
      "Confirm scope, owner and review date before closing.",
    ],
  ];
  useEffect(() => {
    if (slide < 0) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSlide(-1);
      if (e.key === "ArrowRight") setSlide(Math.min(5, slide + 1));
      if (e.key === "ArrowLeft") setSlide(Math.max(0, slide - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [slide]);

  const driverSelect = (
    <select
      aria-label="Focus driver"
      value={d.id}
      onChange={(e) => go(view, e.target.value)}
    >
      {drivers.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
  );
  const kpis = (
    <div className="s-kpis">
      {[
        [
          historyMode ? "Average lives" : "Covered lives",
          plan.lives.toLocaleString("en-US"),
        ],
        [
          historyMode ? "2023 net plan cost" : "Annual baseline",
          compact(plan.annualSpend),
        ],
        [
          historyMode ? "Net PMPM trend" : "Projected trend",
          signedPercent(plan.trendPercent),
        ],
        [
          historyMode ? "2024 net PMPM" : "Projected PMPM",
          money((plan.annualSpend / 12 + delta) / plan.lives),
        ],
      ].map(([label, n], i) => (
        <div key={label}>
          <svg
            className="metric-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d={
                [
                  "M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 4 0 7 M18 15q4 1 3 6",
                  "M3 6h18v14H3z M3 6l14-4v4 M21 11h-6v4h6",
                  "M3 17l7-7 4 4 7-9 M14 5h7v7",
                  "M12 2a10 10 0 1 0 .01 0 M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9 M12 6v2m0 8v2",
                ][i]
              }
            />
          </svg>
          <small>{label}</small>
          <b className={i === 2 ? direction(plan.trendPercent) : undefined}>
            {n}
          </b>
        </div>
      ))}
    </div>
  );
  if (slide >= 0)
    return (
      <main className="studio s-show">
        <header>
          <b>RxNext / {plan.planName}</b>
          <span>Synthetic client · {slide + 1} / 6</span>
          <button onClick={() => setSlide(-1)}>Exit ×</button>
        </header>
        <section>
          <div>
            <small>{slides[slide][0]}</small>
            <h1 className={slide === 1 ? direction(delta) : undefined}>
              {slides[slide][1]}
            </h1>
            <p>{slides[slide][2]}</p>
          </div>
          <aside>
            {slide < 2 ? (
              <>
                <Flow values={values} focus={focus} />
                <p>
                  Average monthly variance ·{" "}
                  <span className={direction(delta)}>
                    {roundedChange(delta)}
                  </span>
                  <br />
                  {d.name} ·{" "}
                  <span className={direction(d.dollars)}>
                    {roundedChange(d.dollars)}
                  </span>
                </p>
              </>
            ) : slide === 5 && internal ? (
              [
                "01   Establish baseline",
                "02   Compare reviews",
                "03   Decide on rollout",
              ].map((v) => <h3 key={v}>{v}</h3>)
            ) : (
              [
                [d.name, roundedChange(d.dollars) + " / mo"],
                ["Annual exposure", money(annual)],
                ["Modeled net", money(net)],
              ].map(([a, b]) => (
                <h3 key={a}>
                  {a}
                  <br />
                  <strong
                    className={a === d.name ? direction(d.dollars) : undefined}
                  >
                    {b}
                  </strong>
                </h3>
              ))
            )}
          </aside>
        </section>
        {notes && <p>{slides[slide][3]}</p>}
        <footer>
          <button onClick={() => setNotes(!notes)}>
            {notes ? "Hide" : "Show"} speaker notes
          </button>
          <button disabled={!slide} onClick={() => setSlide(slide - 1)}>
            ← Back
          </button>
          <button
            className="s-primary"
            onClick={() => (slide === 5 ? go(internal ? "Pilot" : "Brief") : setSlide(slide + 1))}
          >
            {slide === 5 ? (internal ? "Open pilot plan" : "Open client brief") : "Next →"}
          </button>
        </footer>
      </main>
    );
  return (
    <main className="studio s-shell">
      <WorkspaceNav
        active={view}
        driver={d.id}
        summit={historyMode}
        reset={reset}
      />
      <div className="s-body">
        <header>
          <select
            id="client" aria-label="Client"
            value={clients.findIndex(
              (c) => JSON.stringify(c) === JSON.stringify(plan),
            )}
            onChange={(e) => switchPlan(clients[Number(e.target.value)])}
          >
            {!clients.some(
              (c) => JSON.stringify(c) === JSON.stringify(plan),
            ) && <option value="-1">{plan.planName} · custom</option>}
            {clients.map((c, i) => (
              <option key={c.planName} value={i}>
                {c.planName} {i === 0 ? "· 24 months" : "· scenario"}
              </option>
            ))}
          </select>
          <em>Synthetic demo</em>
          {!historyMode && (
            <a href="/reports?edit=1">Edit assumptions</a>
          )}
          <button
            className="s-primary"
            onClick={() => {
              setNotes(false);
              setSlide(0);
            }}
          >
            ▷ Present
          </button>
        </header>
        <section className="s-content">
          <div className="s-title">
            <div>
              <small>
                {view === "Pilot"
                  ? "Internal strategy"
                  : view === "Brief" ? plan.planName + " · Synthetic" : view === "Overview" ? "Annual review" : d.name}
              </small>
              <h1>
                {
                  [
                    "Client overview",
                    "Action plan",
                    "Action plan",
                    "Client brief",
                    "90-day consulting pilot",
                  ][views.indexOf(view)]
                }
              </h1>
            </div>
            {view !== "Pilot" && driverSelect}
            {view === "Pilot" && (
              <button className="s-primary" onClick={() => window.print()}>
                Print / PDF
              </button>
            )}
          </div>
          {view === "Overview" && (
            <>
              <div className="s-hero">
                <div>
                  <small>
                    {historyMode
                      ? "2024 vs 2023 · net plan change"
                      : "Projected annual change"}
                  </small>
                  <h2 title={money(delta * 12, 2)} className={direction(delta)}>
                    {roundedChange(delta * 12)}
                  </h2>
                  <p>{finding}</p>
                  <a href={"/reports?driver=" + d.id}>
                    Explore analytics →
                  </a>
                </div>
                <DriverGraphic
                  drivers={drivers}
                  values={values}
                  focus={focus}
                  historyMode={historyMode}
                  delta={delta}
                  choose={(id) => go("Overview", id)}
                />
              </div>
              {historyMode && <DriverMonths key={d.id} driver={d.id as Group} name={d.name}/>}
              {kpis}
              {historyMode && (
                <>
                  <details className="review-more"><summary>Monthly trends and claim volume</summary>
                  <TrendChart driver={d.id} />
                  <div className="trend-note">
                    {population.distinct.toLocaleString("en-US")} distinct members ·{" "}
                    {data.count.toLocaleString("en-US")} transactions ·{" "}
                    {compact(latest.net / 100)} in 2024 net plan cost
                  </div></details>
                </>
              )}
              <div className="s-grid">
                <article>
                  <small>Recommended review</small>
                  <h2>{title}</h2>
                  <p>{next}</p>
                  <div className="s-links">
                    <a href={"/solutions?opp=" + d.id}>Compare solutions ↗</a>
                    <button onClick={() => go("Actions")}>
                      Build action plan →
                    </button>
                  </div>
                </article>
                <article>
                  <small>Ask RxNext · guided answers</small>
                  <h2>{d.name}</h2>
                  <p>
                    Pick a question for an instant answer or type your own. Uses
                    local formulas and keywords.
                  </p>
                  {questions.map((q) => (
                    <button
                      key={q}
                      aria-pressed={!!answer && asked === q}
                      className="s-chip"
                      onClick={() => ask(q)}
                    >
                      {q}
                    </button>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      ask(prompt);
                    }}
                  >
                    <input
                      aria-label="Ask about this model"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Ask about this model"
                    />
                    <button disabled={!prompt.trim()}>Ask →</button>
                  </form>
                  <div id="guided-result" role="status" aria-atomic="true">
                    {answer && (
                      <div key={count} className="guided-response">
                        <small>
                          Answer {count} · {asked}
                        </small>
                        <p>{answer}</p>
                        {historyMode && (
                          <a href={"/reports?driver=" + d.id + "#ledger"}>
                            Inspect claims for {d.name} →
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              </div>
            </>
          )}
          {(view === "Actions" || view === "Outcomes") && (
            <>
              <div className="plan-tabs">
                <button aria-pressed={view === "Actions"} onClick={() => go("Actions")}>Plan &amp; ownership</button>
                <button aria-pressed={view === "Outcomes"} onClick={() => go("Outcomes")}>Outcomes</button>
              </div>
              <Roadmap record={current} annual={annual} update={update} brief={()=>go("Brief")}/>
            </>
          )}
          {view === "Actions" && (
            <>
              <div className="s-grid">
                <article>
                  <small>{current.candidate}</small>
                  <a className="choose-candidate" href={"/solutions?opp=" + d.id}>Review options ↗</a>
                  <h2>{title}</h2>
                  <p>{next}</p>
                  <label>
                    Owner
                    <input
                      value={current.owner}
                      onChange={(e) => update({ owner: e.target.value })}
                    />
                  </label>
                  <label>
                    Review date
                    <input
                      type="date"
                      value={current.due}
                      onChange={(e) => update({ due: e.target.value })}
                    />
                  </label>
                  <label>
                    Stage
                    <select
                      value={current.stage}
                      onChange={(e) =>
                        update({ stage: Number(e.target.value) })
                      }
                    >
                      {steps.map((v, i) => (
                        <option key={v} value={i}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Decision notes
                    <textarea
                      placeholder="Fictional details only"
                      value={current.notes}
                      onChange={(e) => update({ notes: e.target.value })}
                    />
                  </label>
                  <small>{message || "Changes save in this browser"}</small>
                </article>
                <article>
                  <small>Year-one scenario</small>
                  <h2>{money(net)} modeled net</h2>
                  <p>{businessCase}</p>
                  {(["adoption", "reduction"] as const).map((k) => (
                    <label key={k}>
                      {k === "adoption"
                        ? "Eligible adoption"
                        : "Net cost reduction"}{" "}
                      · {current[k]}%
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={current[k]}
                        onChange={(e) =>
                          update({ [k]: Number(e.target.value) })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    All-in cost ($)
                    <input
                      type="number"
                      min="0"
                      value={current.cost}
                      onChange={(e) =>
                        update({ cost: Math.max(0, Number(e.target.value)) })
                      }
                    />
                  </label>
                  <div className="s-links">
                    <button onClick={() => go("Outcomes")}>
                      Simulate outcomes →
                    </button>

                  </div>
                </article>
              </div>
              <article>
                <small>Client worklist</small>
                {drivers.map((x) => (
                  <button
                    key={x.id}
                    className="s-row"
                    onClick={() => go("Actions", x.id)}
                  >
                    <b>{x.name}</b>
                    <span>{records[x.id]?.owner || x.owner}</span>
                    <span>{steps[records[x.id]?.stage || 0]}</span>
                    <span>{records[x.id]?.due} ↗</span>
                  </button>
                ))}
              </article>
            </>
          )}
          {view === "Outcomes" && (
            <div className="s-grid">
              <article>
                <small>Simulated attainment · {d.name}</small>
                <Rings value={current.progress} />
                <p>
                  Inner to outer rings show one-third, two-thirds and full-year
                  attainment at a constant pace.
                </p>
                <label>
                  Share of modeled gross savings achieved
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={current.progress}
                    onChange={(e) =>
                      update({ progress: Number(e.target.value) })
                    }
                  />
                </label>
              </article>
              <article>
                <small>Simulated year-one net</small>
                <h2>{money(simulated)}</h2>
                <p>
                  {money(gross)} gross × {current.progress}% −{" "}
                  {money(current.cost)} in costs. Gap to target{" "}
                  {money(net - simulated)}.
                </p>
                <h3>Before recognizing savings</h3>
                <p>
                  {measure} Reconcile eligibility, baseline trend, fees and
                  rebates with the client. No realized savings have been
                  verified.
                </p>
                <button className="s-primary" onClick={() => go("Brief")}>
                  Create client brief →
                </button>
              </article>
            </div>
          )}
          {view === "Brief" && (
            <article className="client-paper">
              <div className="paper-top">
                <small>{d.name} · {steps[current.stage]}</small>
                <h2>{title}</h2>
                <p>{finding}</p>
              </div>
              <div className="paper-metrics">
                <div><small>Annual exposure</small><strong>{compact(annual)}</strong></div>
                <div><small>Modeled year one</small><strong>{money(net)}</strong></div>
                <div><small>At {current.progress}% attainment</small><strong>{money(simulated)}</strong></div>
              </div>
              <Sensitivity annual={annual} record={current} update={update}/>
              <h3>Recommendation</h3>
              <p>{current.candidate !== "Pending diligence" && <b>{current.candidate} · </b>}{next}</p>
              <h3>Decision requested</h3>
              <p>Authorize {current.owner} to review feasibility by {current.due}. {measure}</p>
              {current.notes && <><h3>Review notes</h3><p>{current.notes}</p></>}
              <div className="paper-source">
                <small>Financial assumptions</small>
                <p>{businessCase} {historyMode
                  ? "Based on " + data.count.toLocaleString("en-US") + " synthetic transactions in 2023–24. Unpaid rebates are counted separately."
                  : "Based on synthetic projections."} Savings are hypothetical.</p>
              </div>
              <div className="s-links"><button onClick={() => go("Actions")}>← Edit plan</button>
              <button onClick={()=>go("Overview")}>Return to overview →</button>
              <button className="s-primary" onClick={() => window.print()}>Print client brief</button></div>
            </article>
          )}
          {view === "Pilot" && (
            <>
              <article>
                <small>Leadership decision requested</small>
                <h2>Sponsor a two-client dry run</h2>
                <p>
                  Assign one lead consultant, one analyst and one governance
                  reviewer. Compare the current review process with RxNext on
                  two fictional employers. Keep all real client information
                  outside this public demo.
                </p>
              </article>
              {[
                [
                  "Days 1–30",
                  "Baseline the work",
                  "Time a manual review and record each reconciliation step. Agree on the same questions and input assumptions for both methods.",
                ],
                [
                  "Days 31–60",
                  "Run parallel reviews",
                  "Swap reviewer order across cases. Compare preparation time, calculation errors and whether a second consultant can reproduce each recommendation.",
                ],
                [
                  "Days 61–90",
                  "Decide whether to invest",
                  "Proposed thresholds: 25% less preparation time, zero unexplained ledger differences and two reproducible briefs. Report failures alongside wins. Two cases justify a larger trial only.",
                ],
                [
                  "Before any client data",
                  "Require formal approval",
                  "Review IP ownership, client permissions, contracts and data handling. Require an approved environment, tenant isolation, access controls, audit logs and validated claims ingestion before onboarding.",
                ],
              ].map(([a, b, c]) => (
                <article key={a}>
                  <small>{a}</small>
                  <h2>{b}</h2>
                  <p>{c}</p>
                </article>
              ))}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
