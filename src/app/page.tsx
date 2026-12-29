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
import { TrendChart } from "@/components/TrendChart";
import { WorkspaceNav } from "@/components/WorkspaceNav";
import { historical, clientSnapshot, current as latest } from "@/lib/employer";
import { historicalReviews } from "@/lib/studio";

const views = ["Overview", "Actions", "Outcomes", "Brief", "Pilot"];
const colors = ["#5fe3e0", "#9688ff", "#ffac65", "#70a7ff", "#91a4c1"];
function Flow({ values }: { values: number[] }) {
  const total = values.reduce((s, v) => s + Math.abs(v), 0);
  return (
    <svg
      viewBox="0 0 420 240"
      role="img"
      aria-label="Monthly variance split across four drivers and the remaining balance"
    >
      <defs>
        {colors.map((c, i) => (
          <linearGradient key={c} id={"flow" + i}>
            <stop stopColor="#3477fc" />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
      </defs>
      {values.map((v, i) => {
        const width = total ? (Math.abs(v) / total) * 150 : 0;
        const y =
          45 +
          (total
            ? (values.slice(0, i).reduce((sum, x) => sum + Math.abs(x), 0) *
                150) /
              total
            : 0) +
          width / 2;

        const end = y + (i - 2) * 18;
        const d = {
          d: "M12 " + y + " C210 " + y + " 195 " + end + " 402 " + end,
        };
        return (
          <g key={i}>
            <path
              {...d}
              stroke={"url(#flow" + i + ")"}
              strokeWidth={width}
              opacity=".84"
              fill="none"
            />
            {width > 0 && (
              <path
                {...d}
                stroke="#fff"
                opacity=".55"
                strokeWidth="1.4"
                fill="none"
                strokeDasharray="2 13"
                className="stream"
              />
            )}
            <rect
              x="402"
              y={end - width / 2}
              width="7"
              height={width}
              rx="2"
              fill={colors[i]}
            />
          </g>
        );
      })}
      <rect x="5" y="45" width="7" height="150" rx="2" fill="#95baff" />
    </svg>
  );
}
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
  const magnitude = values.reduce((sum, v) => sum + Math.abs(v), 0) || 1;
  const share = delta ? Math.round((d.dollars / delta) * 100) : 0;
  function load(p: DemoProjectionInputs) {
    setPlan(p);
    setRecords(
      Object.fromEntries(
        Object.entries(recommendations).map(([id]) => [
          id,
          readCase(p, id, data.drivers.find((x) => x.id === id)!.owner),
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
        if (saved) p = sanitizeProjectionInputs(JSON.parse(saved));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      money(d.dollars * 12, 2) +
      ")."
    : d.name +
      " accounts for " +
      share +
      "% of the modeled monthly change (" +
      money(d.dollars, 2) +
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
  const slides = [
    [
      "Consulting strategy",
      "A repeatable review for every client",
      "Use one employer scenario to trace a cost change, compare interventions and agree on an accountable next step.",
      "Start with the client question. Where should the benefits team focus its next hour?",
    ],
    [
      historyMode ? "2024 versus 2023 · net plan cost" : "Plan outlook",
      annualChange + " annual change",
      finding,
      historyMode
        ? "Net cost is plan payments plus administration less received rebates. Offsetting declines appear as negative values."
        : "The projection applies the plan trend to annual spend. Select Reports after the walkthrough to trace the underlying events.",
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
      businessCase,
      "Show how adoption, pricing and program costs affect the decision. This is an estimate, not a guarantee.",
    ],
    [
      "Accountability",
      current.owner + " · " + steps[current.stage],
      measure + " Next review " + current.due + ".",
      "Explain the separate simulated outcomes view. Client savings require a validated baseline and measured experience.",
    ],
    [
      "Internal decision",
      "Sponsor a 90-day pilot",
      "Assign a consulting lead, a pharmacy analyst and a data governance reviewer. Test two fictional cases before requesting access to approved data.",
      "Ask for sponsorship, a named owner and a date to review results. Leave the pilot scorecard on screen.",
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
  const [ring, setRing] = useState(false);
  const chart = <Flow values={values} />;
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
          plan.trendPercent.toFixed(1) + "%",
        ],
        [
          historyMode ? "2024 net PMPM" : "Projected PMPM",
          money((plan.annualSpend / 12 + delta) / plan.lives, 2),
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
          <b>{n}</b>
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
            <h1>{slides[slide][1]}</h1>
            <p>{slides[slide][2]}</p>
          </div>
          <aside>
            {slide < 2 ? (
              <>
                {chart}
                <p>
                  Average monthly variance · {money(delta)}
                  <br />
                  {drivers[0].name} leads at {money(drivers[0].dollars)}
                </p>
              </>
            ) : slide === 5 ? (
              [
                "01   Establish baseline",
                "02   Compare reviews",
                "03   Decide on rollout",
              ].map((v) => <h3 key={v}>{v}</h3>)
            ) : (
              [
                [d.name, money(d.dollars) + " / mo"],
                ["Annual exposure", money(annual)],
                ["Modeled net", money(net)],
              ].map(([a, b]) => (
                <h3 key={a}>
                  {a}
                  <br />
                  <strong>{b}</strong>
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
            onClick={() => (slide === 5 ? go("Pilot") : setSlide(slide + 1))}
          >
            {slide === 5 ? "Open pilot plan" : "Next →"}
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
            aria-label="Client"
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
          {historyMode ? (
            <a href="/reports">24-month experience ↗</a>
          ) : (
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
                  : plan.planName + "   /   Synthetic client"}
              </small>
              <h1>
                {
                  [
                    "Client overview",
                    "Action plan",
                    "Outcomes simulator",
                    "Executive brief",
                    "90-day consulting pilot",
                  ][views.indexOf(view)]
                }
              </h1>
            </div>
            {view !== "Pilot" && driverSelect}
            {["Brief", "Pilot"].includes(view) && (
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
                  <h2>{compact(delta * 12)}</h2>
                  <p>{finding}</p>
                  <a href={"/reports?driver=" + d.id + "#ledger"}>
                    {d.events
                      ? "Explore " +
                        d.events.toLocaleString("en-US") +
                        " events"
                      : "Inspect unpaid rebates"}{" "}
                    ↗
                  </a>
                </div>
                <div className={ring ? "variance" : "flow-view"}>
                  <div className="graphic-stage">
                    {ring ? (
                      <svg
                        viewBox="0 0 260 260"
                        role="img"
                        aria-label="Monthly change by driver. Arc lengths show absolute amounts. Negative values offset increases."
                      >
                        <circle
                          cx="130"
                          cy="130"
                          r="123"
                          fill="none"
                          stroke="#a5ceff"
                          opacity=".5"
                          strokeWidth="5"
                          strokeDasharray="1 5.44"
                        />
                        <circle
                          cx="130"
                          cy="130"
                          r="84"
                          fill="#071b36"
                          stroke="#ffffff26"
                        />
                        {values.map((v, i) => {
                          const size = (Math.abs(v) / magnitude) * 100;
                          const start =
                            (values
                              .slice(0, i)
                              .reduce((a, b) => a + Math.abs(b), 0) /
                              magnitude) *
                            100;
                          const active = drivers[i]?.id === d.id;
                          return (
                            <circle
                              key={i}
                              transform="rotate(-90 130 130)"
                              cx="130"
                              cy="130"
                              r="101"
                              pathLength="100"
                              fill="none"
                              stroke={colors[i]}
                              strokeWidth={active ? 28 : 18}
                              opacity={active ? 1 : 0.8}
                              strokeDasharray={
                                Math.max(size * 0.8, size - 0.9) + " 100"
                              }
                              strokeDashoffset={-start}
                              style={{
                                filter: active
                                  ? "drop-shadow(0 0 6px " + colors[i] + "66)"
                                  : undefined,
                              }}
                            />
                          );
                        })}
                        <text
                          x="130"
                          y="120"
                          textAnchor="middle"
                          fill="#b7cee9"
                          fontSize="11"
                          letterSpacing="1.8"
                        >
                          NET / MONTH
                        </text>
                        <text
                          x="130"
                          y="151"
                          textAnchor="middle"
                          fill="white"
                          fontSize="25"
                          fontWeight="750"
                        >
                          {money(delta)}
                        </text>
                      </svg>
                    ) : (
                      chart
                    )}
                  </div>
                  <div
                    className="graphic-toggle"
                    role="group"
                    aria-label="Driver chart"
                  >
                    <button aria-pressed={!ring} onClick={() => setRing(false)}>
                      Flow
                    </button>
                    <button aria-pressed={ring} onClick={() => setRing(true)}>
                      Ring
                    </button>
                  </div>
                </div>
                <div>
                  {[
                    ...drivers.map((x) => x.name),
                    historyMode ? "Other traditional" : "Unallocated",
                  ].map((label, i) => (
                    <button
                      key={label}
                      aria-pressed={drivers[i]?.id === d.id}
                      disabled={i === 4}
                      onClick={() => go("Overview", drivers[i].id)}
                    >
                      <i style={{ background: colors[i] }} />
                      {label}
                      <b>{money(values[i])}</b>
                    </button>
                  ))}
                  <small>
                    {ring ? "Arc size" : "Flow width"} = absolute monthly change
                    <br />
                    Net / month · {money(delta)}
                  </small>
                </div>
              </div>
              {kpis}
              {historyMode && (
                <>
                  <TrendChart />
                  <div className="trend-note">
                    50,000 distinct members ·{" "}
                    {data.count.toLocaleString("en-US")} transactions ·{" "}
                    {money(latest.net / 100)} in 2024 net plan cost
                  </div>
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
          {view === "Actions" && (
            <>
              <div className="s-grid">
                <article>
                  <small>{current.candidate}</small>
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
                    <button onClick={() => go("Brief")}>Client brief →</button>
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
            <>
              {kpis}
              <article>
                <small>Consultant recommendation · {d.name}</small>
                <h2>{title}</h2>
                <p>
                  {finding} {next}
                </p>
                <h3>Financial case</h3>
                <p>
                  {businessCase} At {current.progress}% attainment the simulated
                  net is {money(simulated)}.
                </p>
                <h3>Client decision</h3>
                <p>
                  Authorize a feasibility review with {current.owner} by{" "}
                  {current.due}. {measure}
                </p>
                <p>{current.notes}</p>
                <hr />
                <p>
                  {historyMode
                    ? "Source: " +
                      data.count.toLocaleString("en-US") +
                      " synthetic transactions, 2023–24. Exposure is the positive annual net change by category, with unpaid rebates separated."
                    : "Scenario assumptions allocate 91.8% of modeled change to four drivers."}{" "}
                  Intervention results are hypothetical.
                </p>
              </article>
            </>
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
