"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { type ReportingHistory, names } from "@/lib/employer";
import "./workspace.css";

export const savedKey = (report: ReportingHistory) => report.control ? "glp1-test-claims-v1" : "summit-claims-v1";
export type Pin = { name: string; href: string };
export function savedViews(report: ReportingHistory): Pin[] {
  try {
    return JSON.parse(localStorage.getItem(savedKey(report)) || "[]").filter(
      (p: Pin) => typeof p.name === "string" && p.href.startsWith("/reports?"),
    );
  } catch {
    return [];
  }
}
const icons = [
  "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "M3 20V4m0 16h18M7 15l4-5 4 2 6-8",
  "M12 2l10 10-10 10L2 12zM9 12h6m-3-3v6",
  "M4 5l2 2 4-4M13 6h8M4 13l2 2 4-4M13 14h8M4 21h17",
  "M4 4h16v16H4zM8 8h8M8 12h8M8 16h4",
  "M10 3a7 7 0 1 1 0 14 7 7 0 1 1 0-14M15 15l6 6",
];
function Icon({ id }: { id: number }) {
  return (
    <svg
      aria-hidden
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[id]} />
    </svg>
  );
}
export function WorkspaceNav({
  active,
  driver = "",
  review = "full",
  report,
  reset,
}: {
  active: string;
  driver?: string;
  review?: import("@/lib/business-review").ReviewMode;
  report?: ReportingHistory;
  reset?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDetailsElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState("");
  const [pins, setPins] = useState<Pin[]>([]);
  const [position, setPosition] = useState(0);
  const open = useCallback(() => {
    setPins(report ? savedViews(report) : []);
    setTerm("");
    setPosition(0);
    dialog.current?.showModal();
    field.current?.focus();
  }, [report]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    }
    if (location.hash === "#controls" && panel.current) panel.current.open = true;
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  const portfolio = driver === "portfolio" || (!driver && active==="Opportunities")
    || (active==="Overview" && !report?.control) || (active==="Analytics" && !!report && !report.control);
  const focus = driver && driver!=="portfolio" ? encodeURIComponent(driver) : "";
  const context = focus ? "&driver=" + focus : "";
  const format=review==="full"?"":"&review="+review;
  const overview = (v: string) => "/?view=" + v + context + format;
  const analytics = "/reports" + (focus ? "?driver=" + focus : "");
  const planning = (v:string) => portfolio ? "/?view="+v+"&driver=portfolio"+format : overview(v);
  const pages = [
    ["Overview", overview("overview"), "Overview"],
    ["Analytics", analytics, "Analytics"],
    ["Opportunities", "/solutions" + (!portfolio && focus ? "?opp=" + focus : ""), "Opportunities"],
    ["Action plan", planning("actions"), "Actions"],
    ["Client brief", planning("brief"), "Brief"],
  ];
  const tools = [
    ["Client settings", overview("overview") + "#client"],
    ["Data administration", "/intake"],
    ["Firm pilot", overview("pilot")],
    ["Internal presentation", overview("pilot") + "&present=1"],
  ];
  const currentPage = active === "Outcomes" ? "Actions" : active;
  const extra = report
    ? [
        ["Financial reconciliation", analytics + "#cost"],
        ["Spend and trend drivers", analytics + "#bridge"],
        ["Therapy detail", analytics + "#therapy"],
        ["Modeled opportunities",analytics + "#annual-offers"],
        ...(!report.control ? [["Benchmarks", analytics + "#bench"], ["Rebate guarantees", analytics + "#contract"]] : []),
        ["Drug mix", analytics + "#drugmix"],
        ["Clinical trends", analytics + "#clinical"],
        ["Contract performance", analytics + "#contract"],
        ["Utilization", analytics + "#utilization"],
        ["Downloads", analytics + "#files"],
        ...report.groups.map(id => [
          names[id],
          "/reports?driver=" + id + "#ledger",
        ]),
        ...pins.map((p) => ["Saved · " + p.name, p.href]),
      ]
    : [];
  const q = term.trim().toLowerCase();
  const results = [
    ...pages,
    ["Claims", analytics + (report ? "#ledger" : "#scenario-ledger")],
    ["Outcomes", overview("outcomes")],
    ["Opportunity portfolio", "/solutions"],
    ...tools,
    ...extra,
    ["Present", (active==="Brief"?planning("brief"):overview("overview"))+"&present=1"],
    ...(q && report
      ? Object.keys(report.current.drugs).map((drug) => [
          drug,
          "/reports?q=" + encodeURIComponent(drug) + "#ledger",
        ])
      : []),
  ].filter(([label]) => label.toLowerCase().includes(q));
  if (q && report)
    results.push([
      "Search December claims for “" + term + "”",
      "/reports?q=" + encodeURIComponent(term.trim()) + "#ledger",
    ]);
  return (
    <aside className="work-nav">
      <a href={overview("overview")} className="work-logo">
        <i />
        RxNext
      </a>
      <button className="jump" onClick={open}>
        <Icon id={5} />
        Find or jump<kbd>⌘ K</kbd>
      </button>
      <div className="work-list" role="navigation" aria-label="Client review">
        {pages.map(([label, url, v], i) => (
          <a key={v} href={url} aria-label={label} aria-current={currentPage === v ? "page" : undefined}>
            <Icon id={i} />
            <span>{label}</span>
          </a>
        ))}
      </div>
      <div className="work-tools">
        <details ref={panel}>
          <summary>Settings &amp; demo tools</summary>
          {tools.map(([label,url]) => <a key={label} href={url}>{label}</a>)}
          {reset ? <button onClick={reset}>Reset scenario</button> :
            <a href={overview("overview") + "#controls"}>Demo controls</a>}
        </details>
        <p>Synthetic · saved locally</p>
      </div>
      <dialog
        className="jump-box"
        ref={dialog}
        aria-label="Search workspaces and drugs"
        onKeyDown={(e) => {
          if (
            e.target === field.current &&
            e.key === "Enter" &&
            results[position]
          ) {
            e.preventDefault();
            dialog.current?.querySelectorAll("a")[position]?.click();
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            const i = Math.max(
              0,
              Math.min(
                results.length - 1,
                position + (e.key === "ArrowDown" ? 1 : -1),
              ),
            );
            setPosition(i);
            dialog.current
              ?.querySelectorAll("a")
              [i]?.scrollIntoView({ block: "nearest" });
          }
        }}
      >
        <div className="jump-input">
          <Icon id={5} />
          <input
            ref={field}
            aria-label="Find a destination"
            placeholder={
              report
                ? "Search pages, drugs or saved views"
                : "Search workspaces"
            }
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setPosition(0);
            }}
          />
          <button onClick={() => dialog.current?.close()}>Esc</button>
        </div>
        <div className="jump-results">
          {results.map(([label, url], i) => (
            <a
              key={label + url}
              className={position === i ? "highlight" : ""}
              href={url}
              onFocus={() => setPosition(i)}
              onClick={() => dialog.current?.close()}
            >
              {label}
              <span>↗</span>
            </a>
          ))}
          {reset && (!q || "reset scenario".includes(q)) &&
            <button onClick={() => { dialog.current?.close(); reset(); }}>Reset scenario</button>}
          {!results.length && <p>No results</p>}
        </div>
      </dialog>
    </aside>
  );
}
