import auditFixture from "../audit-employer.json" with { type: "json" };
import fixture from "../control.json" with { type: "json" };
import { auditedRow, header, parseFile, field, controlMember } from "./synthetic.mjs";

export const employers = {
  summit: "Summit Industries", acme: "ACME Holdings",
  harbor: "Harborline Foods", juniper: "Juniper Works", control: "Test Employer · GLP-1", audit:"Test Employer · PBM audit",
};
export const profiles = {
  analyst: { name: "Alex · Analyst", scopes: Object.keys(employers), action: "validate" },
  reviewer: { name: "Sam · Reviewer", scopes: Object.keys(employers), action: "approve" },
  observer: { name: "Jo · Summit viewer", scopes: ["summit"], action: "view" },
};
export const samples = {
  clean: "Balanced batch", duplicate: "Duplicate event",
  mismatch: "Incorrect net cost", ineligible: "Member outside roster",
};

function check(actor, tenant) {
  if (!Object.hasOwn(profiles, actor) || !profiles[actor].scopes.includes(tenant))
    throw Error("Employer unavailable for this profile.");
}

function validate(tenant, sample) {
  if (!Object.hasOwn(samples, sample)) throw Error("Unknown batch.");
  const n = Object.keys(employers).indexOf(tenant) + 1;
  const control = tenant === "audit"?"audit":tenant === "control";
  const member = control==="audit"?"A00001":control ? controlMember : "M0000" + n;
  const rows = control==="audit"?[auditFixture.decemberSample.split(",")]:control ? [fixture.decemberSample.split(",")] : [
    ["R1",member,"2024-12-01","Paid","","Demo A","Demo","other","Retail","A",30,30,12000*n,100,1000,12000*n-900,500,500,50,12000*n-1350,0,"","Generic","RX1","A","Generic",80000*n,12000*n,0,"Exempt",0],
    ["R2",member,"2024-12-02","Rejected","","Demo B","Demo","other","Retail","A",30,30,0,0,0,0,0,0,0,0,0,"Denied","Generic","RX1","B","Generic",80000,12000,0,"Exempt",0],
  ];
  if (!control) rows.forEach((r,i)=>{rows[i]=auditedRow(r).split(",")});
  if (sample === "duplicate") rows.push([...rows[0]]);
  if (sample === "mismatch") rows[0][field.net] = 0;
  if (sample === "ineligible") rows[0][field.member] = "M00400";
  const ids = new Set();
  let net = 0;
  for (const [index, row] of rows.entries()) {
    const line = "Row " + (index + 1);
    if (ids.has(row[field.id])) return { issue: line + " repeats an event ID. Request a corrected file." };
    ids.add(row[field.id]);
    if (row[field.member] !== member) return { issue: line + " has no matching December eligibility." };
    try {
      parseFile(header + "\n" + row.join(","), "2024-12", control);
    } catch {
      return { issue: line + " failed the schema or cents reconciliation check." };
    }
    net += Number(row[field.net]);
  }
  return { net, count: rows.length };
}

// Replay only known commands. Neither stored results nor display labels are trusted.
export function intake(storage, actor, tenant) {
  check(actor, tenant);
  const key = "rxnext:intake:v1:" + tenant;
  const raw = storage.getItem(key);
  const events = JSON.parse(raw ?? "[]");
  if (!Array.isArray(events)) throw Error("Invalid history.");
  let pending = "";
  const approved = new Set();
  function apply(event) {
    if (event.tenant !== tenant || !Number.isFinite(event.time)) throw Error("Invalid history.");
    check(event.actor, tenant);
    const role = profiles[event.actor];
    if (role.action !== event.action || role.action === "view") throw Error("Role cannot perform this step.");
    const result = validate(tenant, event.sample);
    if (approved.has(event.sample)) throw Error("Already approved.");
    if (event.action === "approve") {
      if (pending !== event.sample || result.issue) throw Error("Validation required.");
      approved.add(event.sample);
      pending = "";
    } else {
      if (pending) throw Error("Review the pending batch first.");
      if (!result.issue) pending = event.sample;
    }
    return { ...event, ...result, status: result.issue ? "Blocked" :
      event.action === "approve" ? "Approved" : "Awaiting review" };
  }
  const history = events.map(apply);
  return {
    history, pending, approved,
    submit(action, sample) {
      const event = { tenant, actor, action, sample, time: Date.now() };
      if (storage.getItem(key) !== raw) throw Error("History changed. Refresh before continuing.");
      apply(event);
      storage.setItem(key, JSON.stringify([...events, event]));
    },
  };
}
