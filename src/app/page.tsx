"use client";
import { useState, useEffect, useMemo } from "react";
import type { DemoProjectionInputs } from "@/lib/claims";
import { money, summaryMoney, compactMoney as compact } from "@/lib/format";
import {
  caseKey,
  clients,
  economics,
  decision,
  projectionKey,
  readSelectedPlan,
  readCase,
  recommendations,
  steps,
  type Case,
} from "@/lib/studio";
import "./studio.css";
import {DriverMonths,Roadmap,Sensitivity} from "@/components/ReviewCharts";
import { offers } from "@/lib/claims/interventions.mjs";
import { names, type Group } from "@/lib/employer";
import { DriverGraphic, Flow } from "@/components/DriverGraphic";
import { explain } from "@/lib/attribution";
import { PortfolioBrief, PortfolioPlan, PortfolioSwitch, reach, recommendation } from "@/components/Portfolio";
import { usePortfolio } from "@/components/usePortfolio";
import { portfolioKey } from "@/lib/portfolio";
import { Decision, StressTest } from "@/components/Decision";
import { Change } from "@/components/Change";
import { netResult } from "@/lib/metric-tone";
import { Scorecard } from "@/components/Scorecard";
import { PeriodPicker, usePeriod } from "@/components/Reporting";
import { TrendChart } from "@/components/TrendChart";
import { WorkspaceNav } from "@/components/WorkspaceNav";
import { historyFor, clientSnapshot } from "@/lib/employer";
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
  const original = historyFor(plan);
  const {period:selection,update:changePeriod} = usePeriod(original);
  const period = view==="Overview" ? selection : undefined;
  const report = period?.history ?? original;
  const duration = period?.length ?? 12;
  const comparison = period?.caption ?? "2024 vs 2023";
  const historyMode = !!report;
  const data = useMemo(() => clientSnapshot(plan,report,duration), [plan,report,duration]);
  const trends = [...data.drivers].sort(
    (a, b) => Math.abs(b.dollars) - Math.abs(a.dollars),
  );
  const planning = view === "Actions" || view === "Outcomes" || view === "Brief";
  const portfolioView = (view==="Actions" || view==="Brief") && (!selected || selected==="portfolio");
  const portfolio = usePortfolio(plan,data.opportunities.map(item=>({
    item, record:records[item.id] ?? readCase(plan,item.id,item.owner),
  })));
  const drivers = report && planning ? data.opportunities.map(item => ({
    id:item.id, name:item.name, owner:item.owner,
    dollars:trends.find(t => t.id === item.id)?.dollars ?? 0,
  })) : trends;
  const d = drivers.find((x) => x.id === selected) || drivers[0];
  const opportunity = data.opportunities.find((o) => o.id === d.id)!;
  const annual = opportunity.annual;
  const screen = opportunity.screen;
  const priceBasis = screen ? offers[screen.id as keyof typeof offers].basis : "";
  const proof = screen ? screen.fills.toLocaleString("en-US") + " fills for " + screen.members.toLocaleString("en-US") +
    (screen.members === 1 ? " member" : " members") + " · " + summaryMoney(screen.current/100) + " → " +
    summaryMoney(screen.alternative/100) + " · " + summaryMoney(annual) + " potential annual savings before costs." : "";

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
  const call = decision(annual, current);
  const trend = report?.groups.find(id => id===d.id);
  const evidence = trend && report ? explain(trend, report, period?.attribution).summary : "";
  const modeled = netResult(net);
  const attained = netResult(simulated);
  const [title, next, measure] = (historyMode ? historicalReviews : recommendations)[d.id];
  const delta = data.delta;
  const values = drivers.map(x => x.dollars);
  if (!historyMode) values.push(data.balance);
  const focus = drivers.indexOf(d);
  const share = delta ? Math.round((d.dollars / delta) * 100) : 0;
  function load(p: DemoProjectionInputs) {
    setPlan(p);
    const snapshot = clientSnapshot(p);
    setRecords(
      Object.fromEntries(
        snapshot.opportunities.map(({id, owner}) => [
          id,
          readCase(p, id, owner),
        ]),
      ),
    );
    setAnswer("");
    setSelected("");
    setMessage("");
  }
  useEffect(() => {
    const t = setTimeout(() => {
      load(readSelectedPlan());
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
    editCase(d.id,patch);
  }
  function editCase(id:string,patch:Partial<Case>) {
    const prior = records[id];
    if (!prior) return;
    const newCase = { ...prior, ...patch };
    if (newCase.adoption !== prior.adoption || newCase.reduction !== prior.reduction ||
        newCase.cost !== prior.cost) newCase.decision = undefined;
    setRecords(prev=>({ ...prev, [id]: newCase }));
    try {
      localStorage.setItem(caseKey(plan, id), JSON.stringify(newCase));
      setMessage("Saved in this browser");
    } catch {
      setMessage("Browser storage unavailable. Changes are temporary.");
    }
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
    localStorage.removeItem(portfolioKey(plan));
    data.opportunities.forEach((x) => localStorage.removeItem(caseKey(plan, x.id)));
    switchPlan(clients[0]);
  }
  const costChange = summaryMoney(delta * duration);
  const trendName = trend ? names[trend] : d.name;
  const finding = report?.control
    ? period && !period.full ? report.current.fills+" brand GLP-1 "+(duration===1?"fill":"fills")+" for one member in each period."
    : data.count + " paid brand GLP-1 claims for one member totaled " + money((report.prior.net + report.current.net) / 100) + " over two years."
    : report && !trend ? "This comparison uses 2024 paid fills across drug groups." : !d.dollars
    ? trendName + " had no change in plan cost."
    : trendName + (d.dollars < 0 ? " lowered " : " raised ") +
      (historyMode ? "plan cost by " : "projected annual cost by ") +
      compact(Math.abs(d.dollars) * duration) +
      (delta && share && Math.abs(share)<=100
        ? (share < 0 ? ", offsetting " : ", accounting for ") + Math.abs(share) +
          "% of the net " + (delta < 0 ? "decrease." : "increase.")
        : ".");
  const businessCase = screen
    ? summaryMoney(annual) + " price difference × " + current.adoption + "% adoption × " + current.reduction +
      "% of quoted savings = " + summaryMoney(gross) + " gross. Program costs total " + summaryMoney(current.cost) + "."
    : annual
    ? summaryMoney(annual) + " annual exposure × " + current.adoption +
      "% adoption × " + current.reduction + "% reduction = " + summaryMoney(gross) +
      " gross savings. After " + summaryMoney(current.cost) + " in program costs, the model shows " +
      modeled.summary.toLowerCase() + " in year one."
    : "No cost increase to offset. The model assumes zero gross savings and " +
      summaryMoney(current.cost) + " in program costs. Continue monitoring.";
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
            ? finding + (" " + evidence) +
              (historyMode && delta
                ? " "+comparison+" · Total net plan cost changed by " +
                  summaryMoney(delta * duration) +
                  ". Share of change = " +
                  summaryMoney(d.dollars * duration) +
                  " ÷ " +
                  summaryMoney(delta * duration) +
                  " ≈ " +
                  share +
                  "%."
                : " Total change is " + costChange + ".")
            : "Try asking about spend, potential savings or validation for the selected driver.",
    );
  }
  const internal = view === "Pilot";
  const slides = portfolioView ? [
    [plan.planName, recommendation(portfolio), reach(portfolio), "Confirm which opportunities the client wants to validate."],
    ["Selected portfolio", portfolio.selected.length+" of "+portfolio.rows.length+" opportunities",
      portfolio.selected.map(r=>r.item.name).join(" · "), "Review the scope before discussing savings."],
    ["Annual comparison", summaryMoney(portfolio.potential/100), portfolio.priced ?
      "Repricing selected fills from "+summaryMoney(portfolio.current/100)+" to "+summaryMoney(portfolio.alternative/100)+" at full adoption." :
      "Projected exposure before adoption and pricing assumptions.", "Keep the gross opportunity separate from the net result."],
    ["Modeled year-one net", summaryMoney(portfolio.net/100), summaryMoney(portfolio.beforeCosts/100)+" after adoption, pricing and attainment, less "+summaryMoney(portfolio.cost/100)+" in program costs.",
      "Check assumptions and costs for each offer."],
    ["Accountability","Assign the next review",portfolio.selected.map(r=>(r.record.owner||"Unassigned")+" · "+(r.record.due||"Date pending")).join("\n"),
      "Confirm ownership and timing with each lead."],
    ["Client decision",recommendation(portfolio),"Track net cost and member access after implementation. Measured results are unavailable.",
      "Agree on what must be verified before launch."],
  ] : [
    [
      internal ? "Consulting strategy" : plan.planName,
      internal ? "A repeatable review for every client" : call.title,
      internal ? "Trace a cost change, compare interventions and agree on an accountable next step." : d.name + " · " + call.rationale,
      "Start with the client question. Where should the benefits team focus its next hour?",
    ],
    [
      historyMode ? comparison+" · net plan cost" : "Plan outlook",
      <><Change value={delta * duration} /> cost change</>,
      finding + (" " + evidence),
      historyMode
        ? "Net cost is plan payments plus administration less rebate credits. Down arrows indicate lower cost."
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
      <span key="economics" className={modeled.className}>{modeled.summary}</span>,
      businessCase + " At " + current.progress + "% attainment, the simulation shows " + attained.summary.toLowerCase() + ".",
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
      "Client decision", call.title,
      call.rationale + " Ask " + (current.owner || "the team") + " to review " + (current.candidate === "Pending diligence" ? d.name : current.candidate) + (current.due ? " by " + current.due : "") + ".",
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
      value={portfolioView ? "portfolio" : d.id}
      onChange={(e) => go(view, e.target.value)}
    >
      {(view==="Actions" || view==="Brief") && <option value="portfolio">Selected portfolio ({portfolio.selected.length})</option>}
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
          "Covered lives",
          plan.lives.toLocaleString("en-US"),
        ],
        [
          "Annual baseline",
          compact(plan.annualSpend),
        ],
        [
          "Projected trend",
          <Change key="trend" value={plan.trendPercent} format="percent" />,
        ],
        [
          "Projected PMPM",
          money((plan.annualSpend / 12 + delta) / plan.lives, 2),
        ],
      ].map(([label, n], i) => (
        <div key={i}>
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
            <h1>
              {slides[slide][1]}
            </h1>
            <p>{slides[slide][2]}</p>
          </div>
          <aside>
            {portfolioView ? <>
              <h3>{portfolio.selected.length} selected</h3>
              <h3>Modeled net<br/><strong className={netResult(portfolio.net/100).className}>{summaryMoney(portfolio.net/100)}</strong></h3>
              <h3>Synthetic estimates</h3>
            </> : slide < 2 ? (
              <>
                {report?.control
                  ? <h3>{report.current.fills} paid fills · {money(report.current.net / 100)} per period</h3>
                  : <Flow values={values} focus={focus} />}
                <p>
                  Cost change · <Change value={delta * duration} />
                  <br />
                  {d.name} · <Change value={d.dollars * duration} />
                </p>
              </>
            ) : slide === 5 && internal ? (
              [
                "01   Establish baseline",
                "02   Compare reviews",
                "03   Decide on rollout",
              ].map((v) => <h3 key={v}>{v}</h3>)
            ) : (
              <>
                <h3>{d.name}<br />{screen ? summaryMoney(screen.current/100) + " → " + summaryMoney(screen.alternative/100) : <Change as="strong" value={d.dollars * duration} />}</h3>
                <h3>{screen ? "Gross potential" : "Annual exposure"}<br /><strong>{summaryMoney(annual)}</strong></h3>
                <h3>{modeled.label} · year one<br /><strong className={modeled.className}>{modeled.amount}</strong></h3>
              </>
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
            onClick={() => (slide === 5 ? go(internal ? "Pilot" : "Brief",portfolioView?"portfolio":d.id) : setSlide(slide + 1))}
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
        driver={portfolioView?"portfolio":d.id}
        report={original}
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
                {c.planName} {historyFor(c) ? "· 24 months" : "· scenario"}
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
          <div className={"s-title"+(period?" dashboard-title":"")}>
            <div>
              <small>
                {view === "Pilot"
                  ? "Internal strategy"
                  : view === "Brief" ? plan.planName + " · Synthetic" : view === "Overview" ? historyMode ? "Pharmacy benefits" : "Annual review" : portfolioView ? plan.planName+" · Selected portfolio" : d.name}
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
            {view !== "Pilot" && !period && driverSelect}
            {view === "Pilot" && (
              <button className="s-primary" onClick={() => window.print()}>
                Print / PDF
              </button>
            )}
          </div>
          {view === "Overview" && (
            <>
              {period && <>
                <PeriodPicker period={period} update={next=>{setAnswer("");changePeriod(next)}}>
                  <Scorecard period={period}/>
                </PeriodPicker>
                <div className="driver-heading"><h2>What changed?</h2>{driverSelect}</div>
              </>}
              <div className="s-hero">
                <div>
                  <small>
                    {historyMode
                      ? "Net plan cost change"
                      : "Projected annual cost change"}
                  </small>
                  <h2 title={money(delta * duration, 2)}>
                    <Change value={delta * duration} />
                  </h2>
                  <p>{finding} {evidence}</p>
                  <a href={"/reports?driver=" + d.id}>
                    Explore analytics →
                  </a>
                </div>
                {report?.control ? [report.prior, report.current].map((year, index) =>
                  <div key={index} className="control-year">
                    <small>{index ? period?.currentLabel : period?.priorLabel} · Brand GLP-1</small>
                    <strong>{money(year.net / 100)}</strong>
                    <p>{year.fills} {year.fills===1?"fill":"fills"} × {money(year.net / year.fills / 100)} each</p>
                  </div>
                ) : <DriverGraphic
                  drivers={drivers}
                  values={values}
                  focus={focus}
                  historyMode={historyMode}
                  duration={duration}
                  delta={delta}
                  choose={(id) => go("Overview", id)}
                />}
              </div>
              {report && period ? <details className="review-more" key={comparison}>
                <summary>Monthly detail · {comparison}</summary>
                {period.overlap>0 && <p>Months shared by both periods show the same claims in both series.</p>}
                {report.control ? <div className="control-months">{[0,1].map(i=>
                  <div key={i}><b>{i?period.currentLabel:period.priorLabel}</b>
                    {period.months.slice(i*duration,(i+1)*duration).sort((a,b)=>a.month.localeCompare(b.month)).map(m=>
                      <a key={m.month} aria-label={"Inspect " + m.month + " claims"}
                        title={m.month + " · " + money(m.net / 100)}
                        href={"/reports?month=" + m.month + "&driver=glp1#ledger"}>
                        {new Date(m.month + "-01").toLocaleString("en-US", { month:"short", timeZone:"UTC" })}
                      </a>)}
                  </div>)}</div>
                : <DriverMonths months={period.months} key={d.id} driver={d.id as Group} name={d.name}/>}
                <TrendChart driver={d.id} report={report} period={period}/>
                <div className="trend-note">
                  {period.currentLabel} · {report.current.eligible.toLocaleString("en-US")} eligible {report.current.eligible===1?"member":"members"} ·{" "}
                  {report.current.events.toLocaleString("en-US")} transactions · {compact(report.current.net / 100)} net plan cost
                </div>
              </details> : kpis}
              {screen && <div className="price-link">
                <div><small>Full year 2024 · {opportunity.name} · fictional offer</small>
                  <strong>{summaryMoney(screen.current/100)} → {summaryMoney(screen.alternative/100)}</strong>
                  <p>{screen.fills.toLocaleString("en-US")} eligible fills · {summaryMoney(annual)} potential annual savings before program costs</p>
                </div>
                <div className="s-links">
                  <a className="s-primary" href={"/solutions?opp="+d.id}>Inspect opportunity →</a>
                  <a href="/solutions">Build portfolio →</a>
                </div>
              </div>}
              <div className="review-call">
                <div>
                  <small>{d.name} · year one at {current.progress}% attainment</small>
                  <h2>{call.title}</h2>
                  <p>{annual && call.gap
                    ? "At " + current.adoption + "% adoption and " + current.reduction + (screen ? "% of quoted savings" : "% reduction") + ", the break-even cost is about " +
                      summaryMoney(call.limit) + ". The model assumes " + summaryMoney(current.cost) + "."
                    : call.rationale}</p>
                </div>
                <div>
                  <small>Modeled {attained.label.toLowerCase()}</small>
                  <strong className={attained.className}>{attained.amount}</strong>
                  <button onClick={()=>go("Actions")}>Review assumptions →</button>
                </div>
              </div>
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
                          <a href={"/reports?driver=" + d.id + "&month="+(period?.endMonth??"2024-12")+"#ledger"}>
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
          {portfolioView && (view==="Brief" ? <PortfolioBrief p={portfolio}/> :
            <PortfolioPlan p={portfolio} edit={editCase} open={id=>go("Actions",id)} message={message}/>)}
          {planning && !portfolioView && <PortfolioSwitch p={portfolio} id={d.id}/>}
          {!portfolioView && (view === "Actions" || view === "Outcomes") && (
            <>
              <div className="plan-tabs">
                <button aria-pressed={view === "Actions"} onClick={() => go("Actions")}>Plan &amp; ownership</button>
                <button aria-pressed={view === "Outcomes"} onClick={() => go("Outcomes")}>Outcomes</button>
              </div>
              <Decision annual={annual} record={current} priced={!!screen}/>
              {screen && <div className="price-link"><div><small>{d.name} · 2024 synthetic fills</small>
                <strong>{proof}</strong><p>{priceBasis}</p></div>
                <a className="s-primary" href={"/solutions?opp="+d.id}>Inspect claims →</a></div>}
              <Roadmap record={current} annual={annual} update={update} brief={()=>go("Brief")}/>
            </>
          )}
          {!portfolioView && view === "Actions" && (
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
                  <small>Year one · full attainment</small>
                  <h2 className={modeled.className}>{modeled.summary}</h2>
                  <p>{businessCase}</p>
                  {(["adoption", "reduction"] as const).map((k) => (
                    <label key={k}>
                      {k === "adoption"
                        ? "Eligible adoption"
                        : screen ? "Share of quoted savings" : "Net cost reduction"}{" "}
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
                      min="0" step="0.01"
                      value={current.cost}
                      onChange={(e) =>
                        update({ cost: Math.max(0, Number(e.target.value)), implementation: undefined })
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
              {annual>0 && <StressTest priced={!!screen} key={[d.id,current.adoption,current.reduction].join("/")}
                annual={annual} record={current} update={update} />}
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
                  Simulated share of gross savings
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
                <small>Simulated year one · {attained.label}</small>
                <h2 className={attained.className}>{attained.amount}</h2>
                <p>
                  {summaryMoney(gross)} gross × {current.progress}% −{" "}
                  {summaryMoney(current.cost)} in costs. Gap to full attainment{" "}
                  {summaryMoney(net - simulated)}.
                </p>
                <h3>Before recognizing savings</h3>
                <p>
                  {measure} Verify eligibility, baseline costs, access and
                  final pricing with the client. No realized savings have been
                  verified.
                </p>
                <button className="s-primary" onClick={() => go("Brief")}>
                  Create client brief →
                </button>
              </article>
            </div>
          )}
          {!portfolioView && view === "Brief" && (
            <article className="client-paper">
              <div className="paper-top">
                <small>{d.name} · {steps[current.stage]}</small>
                <h2>{title}</h2>
                <p>{finding} {evidence}</p>
              </div>
              {screen && <p><b>{proof}</b> {priceBasis}</p>}
              <div className="paper-metrics">
                <div><small>{screen ? "Gross potential" : "Annual exposure"}</small><strong>{summaryMoney(annual)}</strong></div>
                <div><small>Full attainment · {modeled.label}</small><strong className={modeled.className}>{modeled.amount}</strong></div>
                <div><small>{attained.label} at {current.progress}% attainment</small><strong className={attained.className}>{attained.amount}</strong></div>
              </div>
              <Decision annual={annual} record={current} priced={!!screen}/>
              {annual>0 && <Sensitivity annual={annual} record={current} update={update}/>}
              <h3>Review priorities</h3>
              <p>{current.candidate !== "Pending diligence" && <b>{current.candidate} · </b>}{next}</p>
              <h3>Decision requested</h3>
              <p>{current.owner || "Assign an owner"} · {current.due || "Choose a review date"}. {annual>0 && call.gap>0
                ? "Review the break-even estimate of about " + summaryMoney(call.limit) + " all-in before considering a pilot."
                : annual>0 ? "Validate the assumptions before committing funds." : "Continue monitoring."} {measure}</p>
              {current.notes && <><h3>Review notes</h3><p>{current.notes}</p></>}
              <div className="paper-source">
                <small>Financial assumptions</small>
                <p>{businessCase} {historyMode
                  ? "Based on " + data.count.toLocaleString("en-US") + " synthetic transactions in 2023–24. The comparison uses final 2024 paid fills only."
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
