"use client";

import { Experience } from "@/components/Experience";
import { historical, employer } from "@/lib/employer";
import { projectionKey } from "@/lib/studio";
import { Ledger } from "@/components/Ledger";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  buildProjectionSnapshot,
  defaultProjectionInputs,
  sanitizeProjectionInputs,
  type DemoProjectionInputs,
} from "@/lib/claims";
import { money } from "@/lib/format";
import {
  metricTone,
  signedMoney,
  signedPercent,
  toneClass,
} from "@/lib/metric-tone";
import { reportViews, type ReportView } from "@/lib/report-data";
import { buildReportViewModel } from "@/lib/report-view";
import "../product.css";

const railIcons = ["◫", "⌁", "⌇", "◇", "≡", "↙"];
const projectionStorageKey = projectionKey;

export default function Reports() {
  const [historyMode, setHistoryMode] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const p =
          JSON.parse(localStorage.getItem(projectionKey) || "null") || employer;
        setHistoryMode(historical(p));
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);
  return historyMode ? <Experience /> : <Scenario />;
}
function Scenario() {
  const router = useRouter();
  const [projection, setProjection] = useState(defaultProjectionInputs);
  const [draft, setDraft] = useState(defaultProjectionInputs);
  const [setupOpen, setSetupOpen] = useState(false);
  const [activeId, setActiveId] = useState("glp1");
  const [notice, setNotice] = useState("");
  const [reportView, setReportView] = useState<ReportView>("Overview");
  const claims = useMemo(
    () => buildProjectionSnapshot(projection),
    [projection],
  );
  const viewModel = useMemo(
    () => buildReportViewModel(reportView, projection, claims),
    [claims, projection, reportView],
  );
  const spendDrivers = viewModel.drivers;
  const active = useMemo(
    () => spendDrivers.find((d) => d.id === activeId) ?? spendDrivers[0],
    [activeId, spendDrivers],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const params = new URLSearchParams(location.search);
        const driver = params.get("driver");
        if (
          driver &&
          ["specialty", "rebate", "glp1", "biosimilar"].includes(driver)
        )
          setActiveId(driver);
        if (params.has("edit")) setSetupOpen(true);
        const saved = localStorage.getItem(projectionStorageKey);
        if (!saved) {
          return;
        }
        const next = sanitizeProjectionInputs(
          JSON.parse(saved) as DemoProjectionInputs,
        );
        setProjection(next);
        setDraft(next);
      } catch {
        setSetupOpen(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function applyProjection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = sanitizeProjectionInputs(draft);
    setProjection(next);
    setDraft(next);
    localStorage.setItem(projectionStorageKey, JSON.stringify(next));
    setSetupOpen(false);
    setNotice("Illustrative projection updated from the new plan assumptions.");
  }

  function resetProjection() {
    setProjection(defaultProjectionInputs);
    setDraft(defaultProjectionInputs);
    localStorage.setItem(
      projectionStorageKey,
      JSON.stringify(defaultProjectionInputs),
    );
    setSetupOpen(true);
  }

  const [unit, setUnit] = useState("Net paid");
  const monthly =
    claims.ledger.reduce((sum, row) => sum + Math.round(row.paid * 100), 0) /
    100;
  const amount = unit === "PMPM" ? monthly / projection.lives : monthly;
  const y = 115 - projection.trendPercent * 1.8;
  const path = "M48 115 L735 " + y;

  return (
    <AppShell
      active="Analytics"
      driver={active.id}
      className="report-app"
      organizationName={projection.planName}
      contextLeft={
        <>
          <span>Enterprise</span>
          <b>/</b>
          <span>Benefits</span>
          <b>/</b>
          <strong>Pharmacy reporting</strong>
        </>
      }
      contextRight={
        <>
          <i className="demo-dot" />
          Demo mode · illustrative projection
          <button type="button" onClick={() => setSetupOpen(true)}>
            Edit assumptions
          </button>
        </>
      }
    >
      <div className="report-shell">
        <aside className="report-rail">
          <div className="rail-heading">
            <span>Analytics</span>
          </div>
          <nav aria-label="Report views">
            {reportViews.map((item, i) => (
              <button
                key={item}
                type="button"
                className={reportView === item ? "active" : undefined}
                onClick={() => setReportView(item)}
              >
                <i>{railIcons[i]}</i>
                <span>{item}</span>
              </button>
            ))}
          </nav>
          <div className="rail-footer">
            <span>Data foundation</span>
            <p>
              <i />
              Projection model <b>v1</b>
            </p>
            <p>
              <i />
              Sample claims <b>DEMO</b>
            </p>
            <p>
              <i className="future" />
              PBM connector <b>OFF</b>
            </p>
          </div>
        </aside>

        <section className="report-canvas">
          <select
            className="mobile-views"
            aria-label="Report view"
            value={reportView}
            onChange={(e) => setReportView(e.target.value as ReportView)}
          >
            {reportViews.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <header className="report-header">
            <div>
              <span>Pharmacy performance · Executive report</span>
              <h1>{reportView}</h1>
              <p>{viewModel.description}</p>
            </div>
            <div className="report-actions">
              <button
                type="button"
                className="dark"
                onClick={() => window.print()}
              >
                Print / PDF
              </button>
            </div>
          </header>

          <div className="projection-banner">
            <div>
              <b>Illustrative projection</b>
              <span>
                Based on {projection.lives.toLocaleString()} lives,{" "}
                {money(projection.annualSpend)} current annual spend, and{" "}
                {projection.trendPercent.toFixed(1)}% expected trend.
              </span>
            </div>
            <button type="button" onClick={() => setSetupOpen(true)}>
              Edit assumptions
            </button>
          </div>

          <div className="report-scope">
            <div>
              <b>Reporting basis</b>
              <span>{claims.scope.basis}</span>
            </div>
            <div>
              <b>Population</b>
              <span>
                {claims.scope.populationLives.toLocaleString()} eligible lives
              </span>
            </div>
            <div>
              <b>Comparison</b>
              <span>{claims.scope.comparison}</span>
            </div>
            <button type="button" onClick={() => setSetupOpen(true)}>
              Change assumptions
            </button>
          </div>

          <div className="report-kpis">
            {viewModel.kpis.map((kpi) => {
              const metric = metricTone(kpi.delta, {
                higherIsWorse: kpi.higherIsWorse,
              });
              const chip =
                kpi.chipTone ??
                (kpi.percent != null
                  ? metricTone(kpi.percent, {
                      higherIsWorse: kpi.higherIsWorse,
                    })
                  : metric);
              return (
                <article key={kpi.id}>
                  <span>{kpi.label}</span>
                  <strong>{kpi.valueLabel}</strong>
                  <p>
                    <b className={toneClass(metric)}>
                      {kpi.deltaValueLabel ??
                        signedMoney(kpi.delta, kpi.deltaDigits ?? 0)}
                    </b>{" "}
                    {kpi.deltaLabel}
                  </p>
                  {kpi.chipLabel ? (
                    <small className={toneClass(chip)}>{kpi.chipLabel}</small>
                  ) : kpi.percent != null ? (
                    <small className={toneClass(chip)}>
                      {signedPercent(kpi.percent)}
                    </small>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className="report-grid">
            <section className="report-panel trend-panel">
              <header>
                <div>
                  <span>Plan-wide scenario · monthly</span>
                  <h2>Baseline to projection</h2>
                </div>
                <div className="report-segments">
                  {["Net paid", "PMPM"].map((label) => (
                    <button
                      key={label}
                      type="button"
                      className={unit === label ? "active" : ""}
                      onClick={() => setUnit(label)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </header>
              <div className="chart-meta">
                <div>
                  <span>Projected {unit}</span>
                  <strong>{money(amount, 2)}</strong>
                </div>
                <div>
                  <span>Change</span>
                  <b>{signedPercent(projection.trendPercent)}</b>
                </div>
                <i>
                  <b />
                  Projected <b />
                  Reference
                </i>
              </div>
              <svg
                className="report-chart"
                viewBox="0 0 760 210"
                role="img"
                aria-label="Modeled monthly change from baseline"
              >
                <defs>
                  <linearGradient id="costFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#2563eb" stopOpacity=".28" />
                    <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g className="chart-grid">
                  <path d="M48 20H735M48 70H735M48 120H735M48 170H735" />
                  <path d="M48 20V180M162 20V180M276 20V180M390 20V180M504 20V180M618 20V180M735 20V180" />
                </g>
                <path className="baseline-line" d="M48 115H735" />
                <path className="cost-area" d={path + " L735 180 L48 180Z"} />
                <path className="cost-line" d={path} />
                <g className="chart-labels">
                  <text x="48" y="202">
                    BASELINE
                  </text>
                  <text x="630" y="202">
                    PROJECTION
                  </text>
                </g>
                <circle cx="735" cy={y} r="5" />
                <text className="chart-callout" x="633" y={y - 10}>
                  {signedPercent(projection.trendPercent)}
                </text>
              </svg>
            </section>

            <aside className="report-panel alert-panel">
              <header>
                <div>
                  <span>Attention queue</span>
                  <h2>{viewModel.queueTitle}</h2>
                </div>
                <b>4 open</b>
              </header>
              {spendDrivers.map((d, i) => (
                <button
                  key={d.id}
                  type="button"
                  className={activeId === d.id ? "alert active" : "alert"}
                  onClick={() => setActiveId(d.id)}
                >
                  <i>{String(i + 1).padStart(2, "0")}</i>
                  <div>
                    <b>{d.name}</b>
                    <span>{d.detail}</span>
                  </div>
                  <strong
                    className={toneClass(
                      metricTone(d.dollars, { higherIsWorse: true }),
                    )}
                  >
                    {signedMoney(d.dollars)}
                  </strong>
                  <em>{d.confidence}%</em>
                </button>
              ))}
              <Link href={"/solutions?opp=" + active.id}>
                Open opportunity pipeline <b>→</b>
              </Link>
            </aside>
          </div>

          <div className="report-detail">
            <section className="report-panel drivers">
              <header>
                <div>
                  <span>Variance decomposition</span>
                  <h2>{viewModel.decompositionTitle}</h2>
                </div>
                <span>Monthly change</span>
              </header>
              <div className="driver-head">
                <span>Driver</span>
                <span>Net variance</span>
                <span>PMPM</span>
                <span>Confidence</span>
              </div>
              {spendDrivers.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={activeId === d.id ? "driver active" : "driver"}
                  onClick={() => setActiveId(d.id)}
                >
                  <div>
                    <b>{d.name}</b>
                    <span>
                      {d.detail} ·{" "}
                      {d.claims ? `${d.claims} claims` : "financial event"}
                    </span>
                  </div>
                  <strong
                    className={toneClass(
                      metricTone(d.dollars, { higherIsWorse: true }),
                    )}
                  >
                    {signedMoney(d.dollars)}
                  </strong>
                  <em
                    className={toneClass(
                      metricTone(d.pmpm, { higherIsWorse: true }),
                    )}
                  >
                    {signedMoney(d.pmpm, 2)}
                  </em>
                  <i>{d.confidence}%</i>
                </button>
              ))}
            </section>

            <aside className="report-panel evidence">
              <header>
                <div>
                  <span>Selected object</span>
                  <h2>{active.name}</h2>
                </div>
                <i className="status">{active.status}</i>
              </header>
              <div className="evidence-value">
                <span>Attributed variance</span>
                <strong
                  className={toneClass(
                    metricTone(active.dollars, { higherIsWorse: true }),
                  )}
                >
                  {signedMoney(active.dollars)}
                </strong>
                <b
                  className={toneClass(
                    metricTone(active.pmpm, { higherIsWorse: true }),
                  )}
                >
                  {signedMoney(active.pmpm, 2)} PMPM
                </b>
              </div>
              <section>
                <span>Finding</span>
                <p>{active.evidence}</p>
              </section>
              <dl>
                <div>
                  <dt>Owner</dt>
                  <dd>{active.owner}</dd>
                </div>
                <div>
                  <dt>Population</dt>
                  <dd>
                    {active.claims
                      ? `${active.claims} claims`
                      : "2 settlement events"}
                  </dd>
                </div>
                <div>
                  <dt>Lineage</dt>
                  <dd>{active.lineage.length} synthetic events</dd>
                </div>
              </dl>
              <button
                type="button"
                className="primary-action"
                onClick={() => router.push("/solutions?opp=" + active.id)}
              >
                Review opportunity →
              </button>
            </aside>
          </div>

          <div id="scenario-ledger"><Ledger key={active.id} rows={claims.ledger} driver={active.id} /></div>
        </section>
      </div>

      {notice ? (
        <div className="beta-toast">
          <b>Opportunity created</b>
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ) : null}

      {setupOpen ? (
        <div className="projection-overlay" role="presentation">
          <form className="projection-setup" onSubmit={applyProjection}>
            <header>
              <div>
                <span>Demo setup</span>
                <h2>Build an illustrative pharmacy projection</h2>
                <p>
                  Enter a few plan assumptions. No claims or member data is
                  uploaded.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSetupOpen(false)}
                aria-label="Close setup"
              >
                ×
              </button>
            </header>
            <div className="projection-fields">
              <label className="wide">
                <span>Employer or plan name</span>
                <input
                  value={draft.planName}
                  onChange={(event) =>
                    setDraft({ ...draft, planName: event.target.value })
                  }
                  placeholder="Example Health Plan"
                  required
                />
              </label>
              <label>
                <span>Covered lives</span>
                <input
                  type="number"
                  min="100"
                  step="1"
                  value={draft.lives}
                  onChange={(event) =>
                    setDraft({ ...draft, lives: Number(event.target.value) })
                  }
                  required
                />
              </label>
              <label>
                <span>Current annual pharmacy spend</span>
                <input
                  type="number"
                  min="100000"
                  step="10000"
                  value={draft.annualSpend}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      annualSpend: Number(event.target.value),
                    })
                  }
                  required
                />
              </label>
              <label>
                <span>Expected annual trend</span>
                <div className="input-suffix">
                  <input
                    type="number"
                    min="-20"
                    max="50"
                    step="0.1"
                    value={draft.trendPercent}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        trendPercent: Number(event.target.value),
                      })
                    }
                    required
                  />
                  <b>%</b>
                </div>
              </label>
              <label>
                <span>Specialty share of spend</span>
                <div className="input-suffix">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={draft.specialtySharePercent}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        specialtySharePercent: Number(event.target.value),
                      })
                    }
                    required
                  />
                  <b>%</b>
                </div>
              </label>
              <label className="wide">
                <span>Primary pressure point</span>
                <select
                  value={draft.pressurePoint}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      pressurePoint: event.target
                        .value as DemoProjectionInputs["pressurePoint"],
                    })
                  }
                >
                  <option value="balanced">Balanced / not sure</option>
                  <option value="glp1">GLP-1 utilization</option>
                  <option value="specialty">Specialty site of care</option>
                  <option value="biosimilar">Biosimilar conversion</option>
                  <option value="rebates">Rebates and guarantees</option>
                </select>
              </label>
            </div>
            <aside>
              <b>What this creates</b>
              <span>
                Projected spend, PMPM, illustrative drivers, and Low/Base/High
                opportunity economics.
              </span>
            </aside>
            <footer>
              <button
                type="button"
                className="text-action"
                onClick={resetProjection}
              >
                Reset example
              </button>
              <div>
                <button type="button" onClick={() => setSetupOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="dark">
                  Generate projection
                </button>
              </div>
            </footer>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
