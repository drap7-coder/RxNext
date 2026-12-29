"use client";
import { demoReader } from "@/lib/claims/history";
import { population, replacements, dimension, field, header, parseFile } from "@/lib/claims/synthetic.mjs";
import { Composition, Channels, Classes, Calendar } from "./AnalyticsVisuals";
import { DrugMix, Ranking, Highlights, type Facet } from "./MixReport";
import { ContractModel } from "./ContractModel";
import { ReportPulse } from "./ReportPulse";
import { pct } from "@/lib/format";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Calibration } from "./Calibration";
import { comparison, mix } from "@/lib/validation";
import { savedKey, savedViews, type Pin } from "./WorkspaceNav";
import { AppShell } from "./AppShell";
import { getPbmClaimsData } from "@/lib/claims";
import {
  months,
  prior as a,
  current as b,
  names,
  employer,
  annualDelta,
  type Group,
} from "@/lib/employer";
import { money, direction, roundedChange } from "@/lib/format";
import "../app/experience.css";

const count = (n: number) => n.toLocaleString("en-US");
const usd = (n: number) => money(n / 100, 2);

import { signedPercent } from "@/lib/metric-tone";
const trend = (x: number, y: number) => signedPercent(100 * (y / x - 1));
const basis = (y: typeof a) => (y.plan + y.memberPaid - y.received) / y.lives;
const groups = Object.keys(names) as Group[];
const base = "/experience/";
const navitus = "https://navitus.com/drug-trend-reports/2024-snapshot/";
const medone =
  "https://medone-rx.com/news/medone-releases-2024-drug-trend-report";
const financial = [
  ["Ingredient", "ingredient"],
  ["Dispensing fees", "fee"],
  ["Member contribution (subtract)", "memberPaid"],
  ["Plan paid before rebates", "plan"],
  ["Administration (add)", "admin"],
  ["Rebates received (subtract)", "received"],
  ["Net plan cost", "net"],
] as const;
const utilization = [
  ["Member-months", (y: typeof a) => count(y.lives)],
  ["Unique eligible", (y: typeof a) => count(y.eligible)],
  ["Members filling prescriptions", (y: typeof a) => count(y.users)],
  ["Net fills", (y: typeof a) => count(y.fills)],
  [
    "Fills per member-year",
    (y: typeof a) => ((12 * y.fills) / y.lives).toFixed(2),
  ],
  ["Days supplied", (y: typeof a) => count(y.days)],
  ["Rejected attempts", (y: typeof a) => count(y.rejects)],
  ["Reversals", (y: typeof a) => count(y.reversals)],
  ["GLP-1 users", (y: typeof a) => count(y.glpUsers)],
  [
    "Specialty share of net cost",
    (y: typeof a) => pct(y.channels.Specialty.net / y.net),
  ],
  [
    "Top 1% of eligible people · net share",
    (y: typeof a) => pct(y.top1 / y.net),
  ],
  [
    "Outside preferred network · fill share",
    (y: typeof a) => pct(y.nonpreferred / y.fills),
  ],
  [
    "Generic lipid therapy days covered",
    (y: typeof a) => pct(y.pdcDays / y.pdcWindow),
  ],
  ["Earned rebate credit", (y: typeof a) => usd(y.earned)],
  ["Outstanding credit", (y: typeof a) => usd(y.rebate)],
] as const;
const benchmarks = [
  ...comparison,
  [
    "Net total PMPM trend",
    trend(basis(a), basis(b)),
    "7.0%",
    "Navitus",
    navitus,
  ],
  [
    "Non-specialty generic fills",
    pct(b.generic / b.traditional),
    "89%",
    "Navitus",
    navitus,
  ],
  ["Days supplied trend", trend(a.days, b.days), "3.1%", "Navitus", navitus],
  [
    "Net cost per day trend",
    trend((basis(a) * a.lives) / a.days, (basis(b) * b.lives) / b.days),
    "3.8%",
    "Navitus",
    navitus,
  ],
  ["Net plan PMPM", usd(b.net / b.lives), "$67.39", "MedOne", medone],
  [
    "Specialty plan PMPM",
    usd(b.channels.Specialty.net / b.lives),
    "$24.13",
    "MedOne",
    medone,
  ],
];
const groupsOf = (y: typeof a, id: Group) =>
  id === "rebate" ? y.rebate : y.groups[id].net;

const tabs = {financials:"Financials",drugmix:"Drug mix",utilization:"Utilization",clinical:"Clinical trends",contract:"Contract performance",ledger:"Claims explorer"};
type Tab = keyof typeof tabs;
const aliases:Record<string,Tab> = {mix:"utilization",drugs:"clinical",files:"ledger",model:"contract"};
type Slice = {facet:Facet; value:string};

export function Experience() {
  getPbmClaimsData();
  const [month, setMonth] = useState("2024-12");
  const [focus, setFocus] = useState<Group>("glp1");
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [raw, setRaw] = useState<{
    month: string;
    lines: string[];
    error?: boolean;
  }>({ month: "", lines: [] });
  const [slice,setSlice] = useState<Slice>();
  const [detail, setDetail] = useState("");
  const [member, setMember] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [feedback, setFeedback] = useState("");
  const [tab,setTab] = useState<Tab>("financials");
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(location.search);
      const hash = location.hash.slice(1);
      const direct = Object.hasOwn(tabs,hash) ? hash as Tab : undefined;
      setTab(direct || (Object.hasOwn(aliases,hash) ? aliases[hash] : !hash && (params.has("month") || params.has("q")) ? "ledger" : "financials"));
      const facet = params.get("facet") as Facet;
      const value = params.get("value") || "";
      setSlice(Object.hasOwn(mix.breakdown,facet) && Object.hasOwn(mix.breakdown[facet],value) ? {facet,value} : undefined);
      const id = params.get("driver") as Group;
      const driver = (params.get("focus") || id) as Group;
      setFocus(groups.includes(driver) ? driver : "glp1");
      setFilter(groups.includes(id) ? id : "");
      const m = params.get("month");
      setMonth(months.find((x) => x.month === m)?.month || "2024-12");
      setQuery(params.get("q") || "");
      const status = params.get("status") || "";
      setStatus(
        ["Paid", "Rejected", "Reversal"].includes(status) ? status : "",
      );
      setPage(0);
      setDetail("");
      setMember("");
      setHistory([]);
      setPins(savedViews());
      if (hash) requestAnimationFrame(() => {
        const target = document.getElementById(hash);
        if (target instanceof HTMLDetailsElement) target.open = true;
        target?.scrollIntoView({block:"start"});
      });
    }
    const t = setTimeout(restore, 0);
    window.addEventListener("popstate", restore);
    return () => {
      clearTimeout(t);
      window.removeEventListener("popstate", restore);
    };
  }, []);
  function link(m = month, id = filter, term = query, kind = status, selection:Slice|null|undefined = slice) {
    const params = new URLSearchParams({ month: m });
    if (id) params.set("driver", id);
    else if (focus !== "glp1") params.set("focus", focus);
    if (selection) {params.set("facet",selection.facet);params.set("value",selection.value)}
    if (term) params.set("q", term);
    if (kind) params.set("status", kind);
    return "/reports?" + params + "#ledger";
  }
  function pin() {
    const href = link();
    const name = [month, slice?.value, names[filter as Group], status, query]
      .filter(Boolean)
      .join(" · ");
    const list = pins.some((p) => p.href === href)
      ? pins.filter((p) => p.href !== href)
      : [{ name, href }, ...pins].slice(0, 8);
    try {
      localStorage.setItem(savedKey, JSON.stringify(list));
      setPins(list);
    } catch {
      setFeedback("Storage unavailable");
    }
  }
  useEffect(() => {
    if (tab !== "ledger") return;
    const controller = new AbortController();
    fetch(base + month + ".csv", { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const lines = [header, ...parseFile(await res.text(), month)];
        if (lines.length !== months.find((m) => m.month === month)!.events + 1)
          throw Error();
        if (!controller.signal.aborted) setRaw({ month, lines });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setRaw({ month, lines: [], error: true });
      });
    return () => controller.abort();
  }, [month,tab]);
  useEffect(() => {
    if (!member) return;
    const controller = new AbortController();
    async function collect() {
      const result = await demoReader.history(member, controller.signal);
      if (!controller.signal.aborted) setHistory(result);
    }
    collect().catch(() => {
      if (!controller.signal.aborted) setHistory(["error"]);
    });
    return () => controller.abort();
  }, [member]);
  const matching = useMemo(() => {
    const term = query.trim().toLowerCase();
    const rows: string[] = [];
    let total = 0,
      fills = 0,
      bridge = 0;
    if (raw.month === month)
      for (const line of raw.lines.slice(1)) {
        if (term && !line.toLowerCase().includes(term)) continue;
        const c = line.split(",");
        if (slice && dimension(c,slice.facet) !== slice.value) continue;
        if (status && c[field.status] !== status) continue;
        const unpaid = Number(c[field.earned]) - Number(c[field.received]);
        if (filter === "rebate" ? unpaid === 0 : filter && c[field.group] !== filter)
          continue;
        rows.push(line);
        total += Number(c[field.net]);
        fills += c[field.status] === "Paid" ? 1 : c[field.status] === "Reversal" ? -1 : 0;
        bridge += filter === "rebate" ? unpaid : Number(c[field.net]) - unpaid;
      }
    return { rows, total, fills, bridge };
  }, [raw, filter, month, query, status, slice]);
  function choose(m: string, id = "", term = "", kind = "", scroll = true, selection:Slice|null = scroll ? null : slice || null) {
    const url = link(m, id, term, kind, selection);
    setTab("ledger");
    setSlice(selection || undefined);
    if (location.pathname + location.search + location.hash !== url)
      window.history.pushState(null, "", url);
    setFeedback("");
    setMonth(m);
    setPage(0);
    setFilter(id);
    if (id) setFocus(id as Group);
    setQuery(term);
    setStatus(kind);
    setDetail("");
    setMember("");
    setHistory([]);
    if (scroll)
      requestAnimationFrame(()=>document.getElementById("ledger")?.scrollIntoView());
  }
  function saveCsv(lines: string[], filename: string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([lines.join("\n") + "\n"], {
        type: "text/csv",
      }),
    );
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function exportRows(lines: string[]) {
    saveCsv([header, ...lines], "Summit-" + (member || month) + ".csv");
  }
  function inspect(facet:Facet,value:string,m:string) {
    choose(m,"","","",true,{facet,value});
  }
  const selected = months.find((m) => m.month === month)!;
  return (
    <AppShell
      active="Analytics"
      driver={focus}
      organizationName={employer.planName}
      contextLeft={<strong>Analytics</strong>}
      contextRight={<Link href={focus === "other" ? "/solutions" : "/solutions?opp=" + focus}>Opportunities →</Link>}
    >
      <div className="exp">
        <header className="analytics-head">
          <div>
            <small>Synthetic commercial plan · Jan 2023 – Dec 2024</small>
            <h1>Analytics</h1>
            <p>
              {count(population.distinct)} distinct members · {count(population.monthly)} active each month ·{" "}
              {count(a.events + b.events)} transactions
            </p>
          </div>
          <button onClick={() => window.print()}>Print / PDF</button>
        </header>
        <nav className="report-jump" aria-label="Analytics sections">
          {Object.entries(tabs).map(([id,label])=>
            <a key={id} href={link().split("#")[0]+"#"+id} aria-current={tab===id?"page":undefined}
              onClick={e=>{
                if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                window.history.pushState(null,"",e.currentTarget.href);
                setTab(id as Tab);
                e.currentTarget.scrollIntoView({block:"nearest",inline:"nearest"});
                window.scrollTo(0,0);
              }}>{label}</a>)}
        </nav>
        {tab==="financials" && <div id="financials">
        <ReportPulse select={setFocus} month={month} choose={choose} focus={focus} />
        <div className="analytics-next">
          <strong>{names[focus]}</strong>
          <a href={focus === "other" ? "/solutions" : "/solutions?opp=" + focus}>Compare opportunities →</a>
        </div>
        <section id="bridge">
          <small>2024 less 2023 · year over year</small>
          <h2>What moved net plan cost?</h2>
          <table>
            <thead>
              <tr>
                <th>Component</th>
                <th>2023</th>
                <th>2024</th>
                <th>Change</th>
                <th>Inspect</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((id) => (
                <tr key={id} className={id === focus ? "focused-driver" : undefined}>
                  <td>{names[id]}</td>
                  <td>{usd(groupsOf(a, id))}</td>
                  <td>{usd(groupsOf(b, id))}</td>
                  <td
                    className={direction(annualDelta(id))}
                    title={money(annualDelta(id), 2)}
                  >
                    {roundedChange(annualDelta(id))}
                  </td>
                  <td>
                    <button onClick={() => choose("2024-12", id)}>
                      Dec ’24 ↘
                    </button>
                  </td>
                </tr>
              ))}
              <tr>
                <th>Net plan cost</th>
                <th>{usd(a.net)}</th>
                <th>{usd(b.net)}</th>
                <th
                  className={direction(b.net - a.net)}
                  title={usd(b.net - a.net)}
                >
                  {roundedChange((b.net - a.net) / 100)}
                </th>
                <td />
              </tr>
            </tbody>
          </table>
          <details><summary>How the change is calculated</summary><p>
            Each drug group deducts earned rebates. The rebate row adds back
            unpaid credits once. Adalimumab includes both reference and
            biosimilar products, separate from other specialty fills. Increases
            are exposure, not guaranteed savings.
          </p></details>
        </section>
        <div id="support">
        <div id="cost">
          <section>
            <small>Financial reconciliation · USD</small>
            <h2>Gross to net</h2>
            <table>
              <thead>
                <tr>
                  <th>Component</th>
                  <th>2023</th>
                  <th>2024</th>
                </tr>
              </thead>
              <tbody>
                {financial.map(([k, f]) => (
                  <tr key={f}>
                    <td>{k}</td>
                    <td>{usd(a[f])}</td>
                    <td>{usd(b[f])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Ingredient + dispensing fee − member contribution = plan paid. Add
              $1.75 per net fill and subtract received rebates for net plan
              cost.
            </p>
          </section>
        </div>
        <section id="bench">
          <small>Commercial reference points · source years shown</small>
          <h2>How does Summit compare?</h2>
          <table>
            <thead>
              <tr>
                <th>Measure</th>
                <th>Summit</th>
                <th>Published</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {benchmarks.map(([k, v, target, name, url]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td
                    className={
                      k.endsWith("trend") ? direction(parseFloat(v)) : undefined
                    }
                  >
                    {v}
                  </td>
                  <td>{target}</td>
                  <td>
                    <a href={url} target="_blank" rel="noreferrer">
                      {name} ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <details><summary>Benchmark methodology</summary><p>
            Compare like periods where possible. KFF list prices are context for
            synthetic ingredient costs, not negotiated rates. ProAct brand and
            generic rows exclude specialty. CVS figures use the employer column,
            not the university plan. Historical KFF thresholds use plan plus
            member cost before rebates, with different years, coverage and
            product mix. Summit has more high spenders than the older sample and
            a concentrated formulary. Navitus reports a commercial book of 3.4
            million members. Our comparison includes plan and member payments
            less received rebates, excluding our administration fee. Days
            reflect net supplied days. Manufacturer fees are not separately
            modeled. MedOne’s reported spend is directional only. Its mix,
            pricing and accounting may differ. These are individual PBM books,
            not national norms or an independent validation.
          </p></details>
        </section>
        </div>
        </div>}
        {tab==="drugmix" && <div id="drugmix"><Composition inspect={inspect}/><DrugMix inspect={inspect}/></div>}
        {tab==="utilization" && <div id="utilization">
          <Channels inspect={inspect}/>
          <Highlights items={[
            ["Net fills",count(b.fills),((12*b.fills)/b.lives).toFixed(2)+" per member-year"],
            ["Members with fills",count(b.users),pct(b.users/b.eligible)+" of eligible members"],
            ["Rejected attempts",count(b.rejects),count(b.reversals)+" reversals"],
          ]}/>
          <Ranking facet="lane" inspect={inspect}/>
          <Ranking facet="network" inspect={inspect}/>
          <Ranking facet="reason" inspect={inspect}/>
          <div className="exp-pair">
          <section>
            <small>Eligibility and use</small>
            <h2>Population profile</h2>
            <table>
              <thead>
                <tr>
                  <th>Measure</th>
                  <th>2023</th>
                  <th>2024</th>
                </tr>
              </thead>
              <tbody>
                {utilization.map(([k, get]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td>{get(a)}</td>
                    <td>{get(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
            <Calibration />
          </div>
        </div>}
        {tab==="clinical" && <div id="clinical">
          <Classes inspect={inspect}/>
          <Ranking facet="class" inspect={inspect}/>
          <div id="drugs"><Ranking facet="drug" inspect={inspect}/></div>
          <p>Classes are mutually exclusive synthetic groupings, not diagnosis codes. Adalimumab is tracked separately from other inflammation therapies.</p>
        </div>}
        {tab==="contract" && <div id="contract"><ContractModel inspect={inspect}/></div>}
        {tab==="ledger" && <>
        <div id="ledger">
        <Calendar month={month} choose={m=>choose(m,filter,query,status,false)}/>
        <section>
          <small>Claims · {filter ? names[filter as Group] : "All components"}</small>
          <h2>
            {month} · {usd(selected.net)} net plan cost
          </h2>
          {slice && <button onClick={()=>choose(month,filter,query,status,false,null)}>Remove {slice.facet} filter · {slice.value} ×</button>}
          <div className="exp-controls">
            <select
              aria-label="Service month"
              value={month}
              onChange={(e) =>
                choose(e.target.value, filter, query, status, false)
              }
            >
              {months.map((m) => (
                <option key={m.month}>{m.month}</option>
              ))}
            </select>
            <select
              aria-label="Driver"
              value={filter}
              onChange={(e) =>
                choose(month, e.target.value, query, status, false)
              }
            >
              <option value="">All components</option>
              {groups.map((x) => (
                <option key={x} value={x}>
                  {names[x]}
                </option>
              ))}
            </select>
            <select
              aria-label="Status"
              value={status}
              onChange={(e) => {
                choose(month, filter, query, e.target.value, false);
              }}
            >
              <option value="">All statuses</option>
              <option>Paid</option>
              <option>Reversal</option>
              <option>Rejected</option>
            </select>
            <input
              aria-label="Claim search"
              placeholder="Drug, claim, member, network…"
              value={query}
              onChange={(e) => {
                setPage(0);
                setQuery(e.target.value);
                setFeedback("");
                setDetail("");
                setMember("");
                setHistory([]);
                window.history.replaceState(
                  null,
                  "",
                  link(month, filter, e.target.value),
                );
              }}
            />
            <button onClick={() => choose(month)}>Clear</button>
          </div>
          <div className="exp-controls view-tools">
            <button onClick={pin}>
              {pins.some((p) => p.href === link())
                ? "★ Remove saved view"
                : "☆ Save view"}
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.origin + link());
                  setFeedback("Link copied");
                } catch {
                  setFeedback("Copy the address from your browser");
                }
              }}
            >
              Copy link
            </button>
            {filter && filter !== "other" && (
              <>
                <a href={"/solutions?opp=" + filter}>Compare options</a>
                <a href={"/?view=actions&driver=" + filter}>Action plan →</a>
              </>
            )}
            <span role="status">{feedback}</span>
          </div>
          {pins.length > 0 && (
            <div className="exp-controls">
              <small>Saved on this device</small>
              {pins.map((p) => (
                <a key={p.href} href={p.href}>
                  {p.name}
                </a>
              ))}
            </div>
          )}
          {raw.month !== month ? (
            <p>Loading transactions…</p>
          ) : raw.error ? (
            <p>Month unavailable. Reload to retry.</p>
          ) : (
            <>
              <p>
                {count(matching.rows.length)} events · {count(matching.fills)}{" "}
                net fills · {usd(matching.total)} net plan cost{" "}
                {filter &&
                  " · " +
                    usd(matching.bridge) +
                    " attributed to " +
                    names[filter as Group]}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Transaction</th>
                    <th>Member</th>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Status</th>
                    <th>Net</th>
                  </tr>
                </thead>
                <tbody>
                  {matching.rows
                    .slice(page * 10, page * 10 + 10)
                    .map((line) => {
                      const c = line.split(",");
                      return (
                        <tr key={c[field.id]}>
                          <td>
                            <button
                              onClick={() => {
                                setMember("");
                                setHistory([]);
                                setDetail(line);
                                requestAnimationFrame(() =>
                                  document
                                    .querySelector(".exp-detail")
                                    ?.scrollIntoView({ block: "center" }),
                                );
                              }}
                            >
                              {c[field.id]} +
                            </button>
                          </td>
                          <td>
                            <button
                              onClick={() => {
                                setHistory([]);
                                setMember(c[field.member]);
                                setDetail(line);
                                requestAnimationFrame(() =>
                                  document
                                    .querySelector(".exp-detail")
                                    ?.scrollIntoView({ block: "center" }),
                                );
                              }}
                            >
                              {c[field.member]} ↗
                            </button>
                          </td>
                          <td>{c[field.date]}</td>
                          <td>{c[field.drug]}</td>
                          <td>{c[field.status]}</td>
                          <td>{usd(+c[field.net])}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
              <div className="exp-controls">
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  ← Previous
                </button>
                {page + 1} / {Math.max(1, Math.ceil(matching.rows.length / 10))}
                <button
                  disabled={(page + 1) * 10 >= matching.rows.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next →
                </button>
                <button
                  disabled={!matching.rows.length}
                  onClick={() => exportRows(matching.rows)}
                >
                  Filtered CSV · cents ↓
                </button>
              </div>
              {detail && (
                <div className="exp-detail">
                  {detail.split(",").map((v, i) => (
                    <div key={i}>
                      <small>{raw.lines[0].split(",")[i]}</small>
                      <b>{(i >= field.ingredient && i <= field.net) || [field.deductible,field.awp,field.ceiling].includes(i) ? usd(+v) : v || "—"}</b>
                    </div>
                  ))}
                </div>
              )}
              {member && (
                <div>
                  <h3>{member} · all 24 months</h3>
                  {!history.length ? (
                    "Loading member history…"
                  ) : history[0] === "error" ? (
                    "Could not load full history."
                  ) : (
                    <>
                      <p>
                        {history.length} transactions ·{" "}
                        {usd(
                          history.reduce(
                            (n, l) => n + Number(l.split(",")[field.net]),
                            0,
                          ),
                        )}{" "}
                        net
                      </p>
                      <button onClick={() => exportRows(history)}>
                        Download member history · cents ↓
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setMember("");
                      setHistory([]);
                    }}
                  >
                    Close
                  </button>
                </div>
              )}
              <p>
                Select a transaction for its cost breakdown. A member link loads indexed
                synthetic history across all 24 months. Reversed payments cancel
                the original. Rejected attempts have zero financial impact.
              </p>
            </>
          )}
        </section></div>
        <details className="analysis-support" id="files">
          <summary>Downloads &amp; methodology</summary>
          <section>
          <small>Reproduce the analysis</small>
          <h2>Download the source files</h2>
          <div className="exp-controls">
            {["members.csv", "2023.csv.gz", "2024.csv.gz"].map(
              (file) => (
                <a key={file} href={base + file} download>
                  {file} ↓
                </a>
              ),
            )}
            {/* Use the full validated month, independent of filters and CDN filenames. */}
            <button disabled={raw.month !== month || raw.error}
              onClick={() => saveCsv(raw.lines, month + ".csv")}>
              {month}.csv ↓
            </button>
          </div>
          <p>
            CSV money fields use signed integer cents. Join member IDs to the
            inclusive eligibility months. Divide annual net cents by 100 and
            eligible member-months for PMPM. Count paid rows minus reversals for
            fills. Use the same signs for supply and quantity. Each reversal
            references its original ID.
          </p>
          <details>
            <summary>Model assumptions and limitations</summary>
            <p>
              Seeded simulation with {count(population.distinct)} distinct people, {count(replacements)} exits matched
              by {count(replacements)} entries and a fixed {count(population.monthly)} active lives. Coverage, age,
              family, therapy selection, adherence, seasonality, channel,
              pricing and settlement terms are fictional. This limited product
              list is not a complete formulary. No actual NDCs, medical claims,
              negotiated prices or clinical decisions are represented.
            </p>
            <p>
              Earned credits are percentages of ingredient cost by therapy. The
              fictional agreement requires full payment. For brand fills from
              July through December 2024, 96.4% is credited, rounded by
              transaction. Receipt is attributed to service month. Unpaid credit
              is a reconciliation flag rather than proof of breach.
            </p>
            <p>
              Generic lipid coverage pools covered days from first annual fill
              to eligibility end or year-end for members with at least two fills
              and 90 days of follow-up. Overlap carries forward within the year
              only. Top 1% uses annual net spend ranked over all eligible
              members, rounded up. Neither measure is risk adjusted.
            </p>
          </details>
          </section>
        </details>
        </>}
      </div>
    </AppShell>
  );
}
