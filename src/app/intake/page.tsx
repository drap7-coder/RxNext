"use client";
import { useEffect, useState } from "react";
import { summit, control, audit } from "@/lib/employer";
import { WorkspaceNav } from "@/components/WorkspaceNav";
import { projectionKey } from "@/lib/studio";
import { employers, profiles, samples, intake } from "@/lib/claims/intake.mjs";
import "./intake.css";

const labels: Record<string, string> = samples;
const companies: Record<string, string> = employers;
const users: Record<string, { name: string; scopes: string[]; action: string }> = profiles;
type Workspace = ReturnType<typeof intake>;

export default function IntakePage() {
  const [actor, setActor] = useState("analyst");
  const [tenant, setTenant] = useState("summit");
  const [sample, setSample] = useState("duplicate");
  const [workspace, setWorkspace] = useState<Workspace>();
  const [error, setError] = useState("");
  const user = users[actor];

  function load(profile: string, employer: string) {
    setActor(profile);
    setTenant(employer);
    try {
      setWorkspace(intake(localStorage, profile, employer));
      setError("");
    } catch {
      setWorkspace(undefined);
      setError("Cannot read local history. Check browser storage and refresh.");
    }
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const plan = JSON.parse(localStorage.getItem(projectionKey) || "null");
        const id = Object.keys(companies).find(k => companies[k] === plan?.planName);
        load("analyst", id || "summit");
      } catch {
        load("analyst", "summit");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    function refresh() { load(actor, tenant); }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [actor, tenant]);

  const pending = workspace?.pending;
  const reviewing = user.action === "approve";
  const selected = pending || sample;
  const done = workspace?.approved.has(selected);
  const latest = workspace?.history.at(-1);
  function submit() {
    try {
      workspace?.submit(user.action, selected);
      load(actor, tenant);
    } catch {
      load(actor, tenant);
      setError("Change not saved. Check the latest history and browser storage.");
    }
  }
  return (
    <main className="work-shell intake">
      <WorkspaceNav active="Intake" report={tenant==="audit"?audit:tenant === "summit" ? summit : tenant === "control" ? control : undefined} />
      <div className="intake-body">
        <small>DATA OPERATIONS / SYNTHETIC DEMO</small>
        <h1>Claims intake</h1>
        <p>Validate a December 2024 sample, then switch to a reviewer to approve it.
          These samples never change report totals.</p>
        <div className="intake-grid">
          <label>Simulated profile
            <select disabled={!workspace} value={actor} onChange={e => {
              const id = e.target.value;
              load(id, users[id].scopes.includes(tenant) ? tenant : "summit");
            }}>
              {Object.entries(users).map(([id, u]) => <option key={id} value={id}>{u.name}</option>)}
            </select>
          </label>
          <label>Intake employer
            <select disabled={!workspace} value={tenant} onChange={e => load(actor, e.target.value)}>
              {user.scopes.map(id => <option key={id} value={id}>{companies[id]}</option>)}
            </select>
          </label>
        </div>
        <section>
          <small>{companies[tenant]} / DEMO BATCH</small>
          <h2>{pending ? "Ready for review" : "Check a sample"}</h2>
          <div className="intake-grid">
            <label>Built-in claims file
              <select value={selected} disabled={!workspace || !!pending || user.action !== "validate"}
                onChange={e => setSample(e.target.value)}>
                {Object.entries(labels).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            {user.action === "view" ? <p>View only</p> :
              <button onClick={submit} disabled={!workspace || done || reviewing !== !!pending}>
                {done ? "Already approved" : reviewing ? "Approve batch" : "Run validation"}
              </button>}
          </div>
          <div role="status">
            {error || (pending ? "Checks passed. Sam can approve this batch." :
              reviewing ? "No batch awaiting review." :
              (latest?.sample === selected && latest?.issue) || (latest?.sample === selected && latest?.status === "Approved" ? "Approval saved on this device." :
              "Check duplicate IDs, eligibility, schema and net cost."))}
          </div>
        </section>
        <section>
          <h2>Activity · {companies[tenant]}</h2>
          {!workspace?.history.length && !error && <p>No batches checked yet.</p>}
          {workspace?.history.slice().reverse().map((event, i) =>
            <article key={i}>
              <div><strong>{labels[event.sample]}</strong>
                <p>{users[event.actor].name} · {new Date(event.time).toLocaleString()}</p>
                {event.issue || event.count + (event.count === 1 ? " event · $" : " events · $") + (event.net / 100).toFixed(2) + " net"}
              </div>
              <b>{event.status}</b>
            </article>)}
        </section>
        <p>Intake profiles simulate permissions only. Anyone can switch profiles.
          Activity stays in this browser and can be erased. Employer selection applies only to intake.</p>
      </div>
    </main>
  );
}
