// Reproducible fictional pharmacy experience, no source files or external services.
import {
  mkdirSync,
  writeFileSync,
  appendFileSync,
  readFileSync,
} from "node:fs";
import { gzipSync } from "node:zlib";
const dir = "public/experience/";
mkdirSync(dir, { recursive: true });
let seed = 437291;
function random() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const n = (max) => Math.floor(random() * max);
const pick = (list) => list[n(list.length)];
const chance = (p) => random() < p;
const cents = Math.round;
const zero = () => ({
  events: 0,
  fills: 0,
  days: 0,
  ingredient: 0,
  fee: 0,
  memberPaid: 0,
  plan: 0,
  earned: 0,
  received: 0,
  admin: 0,
  net: 0,
  traditional: 0,
  generic: 0,
  specialty: 0,
  glp1: 0,
  biosimilar: 0,
  rebate: 0,
  other: 0,
  reversals: 0,
  rejects: 0,
  mail: 0,
  nonpreferred: 0,
});
const months = Array.from({ length: 24 }, (_, i) => ({
  ...zero(),
  month: new Date(Date.UTC(2023, i)).toISOString().slice(0, 7),
  lives: 0,
}));
const years = [0, 1].map(() => ({
  ...zero(),
  lives: 0,
  users: 0,
  top1: 0,
  drugs: {},
  groups: {},
  channels: {},
  pdcDays: 0,
  pdcWindow: 0,
  maintenanceUsers: 0,
  glpUsers: 0,
}));
const costs = [[], []];
const header =
  "id,member,date,status,original,drug,class,group,channel,network,quantity,days,ingredient,fee,memberPaid,plan,earned,received,admin,net,refill,reason,type,pharmacy,rx";
const members = [
  "member,family,relationship,ageAtEntry,sex,firstMonth,lastMonth",
];
const files = months.map((m) => dir + m.month + ".csv");
files.forEach((f) => writeFileSync(f, header + "\n"));
const buffers = months.map(() => []);
// name, class, type, package price in dollars, rebate fraction, quantity, days
const chronic = [
  ["atorvastatin 20mg", "Lipids"],
  ["lisinopril 10mg", "Blood pressure"],
  ["metformin ER 500mg", "Diabetes", 18, 60],
  ["levothyroxine 75mcg", "Thyroid"],
  ["sertraline 50mg", "Mental health"],
  ["amlodipine 5mg", "Blood pressure"],
  ["omeprazole 20mg", "GI"],
  ["losartan 50mg", "Blood pressure"],
  ["rosuvastatin 10mg", "Lipids"],
  ["escitalopram 10mg", "Mental health"],
  ["gabapentin 300mg", "Neurology", 24, 90],
  ["bupropion XL 150mg", "Mental health", 23],
  ["montelukast 10mg", "Respiratory"],
  ["hydrochlorothiazide 25mg", "Blood pressure"],
  ["trazodone 50mg", "Mental health"],
  ["cetirizine 10mg", "Allergy"],
  ["duloxetine 30mg", "Mental health", 21],
  ["ezetimibe 10mg", "Lipids"],
  ["fluoxetine 20mg", "Mental health"],
  ["topiramate 50mg", "Neurology", 19, 60],
];
const brand = [
  ["Jardiance 10mg", "Diabetes", 568],
  ["Eliquis 5mg", "Cardiology", 556, 60],
  ["Farxiga 10mg", "Diabetes", 543],
  ["Trelegy Ellipta 100mcg", "Respiratory", 623, 1],
  ["Breo Ellipta 100mcg", "Respiratory", 378, 1],
  ["Linzess 145mcg", "GI", 503],
  ["Januvia 100mg", "Diabetes", 518],
  ["Nurtec ODT 75mg", "Migraine", 941, 8],
];
const acute = [
  ["amoxicillin 500mg", "Infection", 11, 21, 7],
  ["azithromycin 250mg", "Infection", 16, 6, 5],
  ["ibuprofen 600mg", "Pain", 9, 20, 5],
  ["ondansetron 4mg", "GI", 14, 12, 4],
  ["prednisone 10mg", "Inflammation", 10, 15, 5],
  ["benzonatate 100mg", "Respiratory", 18, 21, 7],
  ["fluticasone 50mcg", "Allergy", 21, 1, 30],
  ["doxycycline 100mg", "Infection", 16, 14, 7],
];
const pediatric = [
  ["amoxicillin 400mg/5mL", "Infection", 18, 100, 10],
  ["cefdinir 250mg/5mL", "Infection", 34, 60, 10],
  ["ibuprofen 100mg/5mL", "Pain", 9, 120, 5],
];
const special = [
  ["Dupixent 300mg", "Dermatology", 3560, 2],
  ["Biktarvy 50mg", "HIV", 3800, 30],
  ["Otezla 30mg", "Inflammation", 4330, 60],
  ["Enbrel 50mg", "Inflammation", 6550, 4],
  ["Rinvoq 15mg", "Inflammation", 5960, 30],
  ["Ibrance 125mg", "Oncology", 13600, 21],
  ["Trikafta combination", "Cystic fibrosis", 25800, 84],
];
const start = Date.UTC(2023, 0, 1);
const date = (i) => new Date(start + i * 86400000).toISOString().slice(0, 10);
const dates = Array.from({ length: 731 }, (_, i) => date(i));
const cutoffs = Array.from(
  { length: 25 },
  (_, i) => (Date.UTC(2023, i) - start) / 86400000,
);
let sequence = 0;
function flush(m) {
  appendFileSync(files[m], buffers[m].join(""));
  buffers[m] = [];
}
for (let i = 0; i < 50000; i++) {
  const id = "M" + String(i + 1).padStart(5, "0");
  const family = Math.floor(i / 4);
  const role = ["Employee", "Employee", "Spouse", "Dependent"][i % 4];
  const age = role === "Dependent" ? n(26) : 22 + n(43);
  const sex = chance(0.51) ? "F" : "M";
  const entry = i >= 46000 ? 1 + (Math.floor((i - 46000) / 4) % 23) : 0;
  const exit = i < 4000 ? 1 + (family % 23) : 24;
  members.push(
    [
      id,
      "F" + (2 * family + (i % 4 === 0 ? 0 : 1)),
      role,
      age,
      sex,
      months[entry].month,
      months[exit - 1].month,
    ].join(","),
  );
  for (let j = entry; j < exit; j++) {
    months[j].lives++;
    years[+(j >= 12)].lives++;
  }
  const spend = [0, 0],
    used = [false, false],
    glpUsed = [false, false],
    coverage = [[], []];
  const adult = age >= 18;
  const adherence = 0.72 + random() * 0.27;
  const network = chance(0.093) ? "Outside preferred" : "Preferred";
  const scripts = [];
  const risk = random();
  const number = adult
    ? Math.min(
        6,
        Math.floor(
          (age < 35 ? 0.75 : age < 50 ? 1.22 : 2.08) * -Math.log(1 - risk) +
            0.3,
        ),
      )
    : 0;
  const pool = [...chronic];
  for (let k = 0; k < number; k++) {
    const [name, cls, price = 10 + n(11), qty = 30] = pool.splice(
      n(pool.length),
      1,
    )[0];
    if (scripts.some((d) => d[1] === cls)) continue;
    scripts.push([name, cls, "Generic", price, 0, qty, 30]);
  }
  if (!adult && age >= 6 && chance(0.23))
    scripts.push(["montelukast 5mg", "Respiratory", "Generic", 14, 0, 30, 30]);
  if (adult && chance(0.1 + (age > 50 ? 0.05 : 0))) {
    const [name, cls, price, qty = 30] = pick(brand);
    scripts.push([name, cls, "Brand", price, 0.34, qty, 30]);
  }
  if (adult && chance(0.057)) {
    const weight = chance(0.36);
    scripts.push([
      weight ? "Wegovy 2.4mg" : pick(["Ozempic 1mg", "Trulicity 1.5mg"]),
      "GLP-1",
      "Brand",
      weight ? 1275 : 938,
      0.34,
      weight ? 4 : 1,
      28,
    ]);
  }
  if (adult && chance(0.013)) {
    const [name, cls, price, qty] = pick([
      ...special.slice(0, 5),
      ...special.slice(0, 4),
      ...special.slice(0, 3),
      ...special.slice(0, 3),
      ...special.slice(0, 3),
      ...special,
    ]);
    scripts.push([name, cls, "Specialty", price, 0.18, qty, 28]);
  } else if (adult && chance(0.0055))
    scripts.push(["Humira 40mg", "Adalimumab", "Specialty", 6750, 0.49, 2, 28]);
  function fill(day, drug, channel, refill) {
    const [name, cls, type, price, discount, qty, days] = drug;
    const m = +dates[day].slice(5, 7) - 1 + (day >= 365 ? 12 : 0);
    const y = +(m >= 12);
    const group =
      cls === "GLP-1"
        ? "glp1"
        : cls === "Adalimumab"
          ? "biosimilar"
          : type === "Specialty"
            ? "specialty"
            : "other";
    const multiplier = channel === "Mail" ? 3 : 1;
    const ingredient = cents(
      price *
        100 *
        multiplier *
        (0.94 + 0.12 * random()) *
        (network === "Preferred" ? 1 : 1.065) *
        (channel === "Mail" ? 0.945 : 1) *
        (y ? (type === "Generic" ? 0.985 : 1.032) : 1),
    );
    const fee = channel === "Mail" ? 50 : type === "Specialty" ? 350 : 135;
    const memberPaid = Math.min(
      ingredient + fee,
      (type === "Generic" ? 900 : type === "Brand" ? 4200 : 12500) *
        (channel === "Mail" ? 2 : 1),
    );
    const plan = ingredient + fee - memberPaid;
    const earned = cents(ingredient * discount);
    const received =
      m >= 18 && type === "Brand" ? cents(earned * 0.964) : earned;
    const admin = 175;
    const net = plan - received + admin;
    function event(status, original = "", reason = "") {
      const key = "R" + ++sequence;
      const sign = status === "Rejected" ? 0 : status === "Reversal" ? -1 : 1;
      const amounts = [
        ingredient,
        fee,
        memberPaid,
        plan,
        earned,
        received,
        admin,
        net,
      ].map((x) => x * sign);
      buffers[m].push(
        [
          key,
          id,
          dates[day],
          status,
          original,
          name,
          cls,
          group,
          channel,
          network,
          qty * multiplier,
          days * multiplier,
          ...amounts,
          refill,
          reason,
          type,
          channel === "Mail"
            ? "MAIL01"
            : channel === "Specialty"
              ? "SP" + (i % 4)
              : "RX" + (i % 192),
          id + "-" + name.split(" ")[0],
        ].join(",") + "\n",
      );
      if (buffers[m].length >= 5000) flush(m);
      for (const t of [months[m], years[y]]) {
        t.events++;
        t.rejects += +(sign === 0);
        t.reversals += +(sign < 0);
        t.fills += sign;
        t.days += sign * days * multiplier;
        t.ingredient += sign * ingredient;
        t.fee += sign * fee;
        t.memberPaid += sign * memberPaid;
        t.plan += sign * plan;
        t.earned += sign * earned;
        t.received += sign * received;
        t.admin += sign * admin;
        t.net += sign * net;
        t[group] += sign * (plan - earned + admin);
        t.rebate += sign * (earned - received);
        if (type === "Generic") t.generic += sign;
        if (type !== "Specialty") t.traditional += sign;
        if (channel === "Mail") t.mail += sign;
        if (network !== "Preferred") t.nonpreferred += sign;
      }
      const groupTotal = (years[y].groups[group] ??= {
        events: 0,
        fills: 0,
        net: 0,
      });
      groupTotal.events++;
      groupTotal.fills += sign;
      groupTotal.net += sign * (plan - earned + admin);
      const channelTotal = (years[y].channels[channel] ??= {
        fills: 0,
        net: 0,
      });
      channelTotal.fills += sign;
      channelTotal.net += sign * net;
      const drugTotal = (years[y].drugs[name] ??= { fills: 0, net: 0 });
      drugTotal.fills += sign;
      drugTotal.net += sign * net;
      spend[y] += sign * net;
      return key;
    }
    if (chance(type === "Generic" ? 0.039 : 0.13)) {
      event(
        "Rejected",
        "",
        pick(["Refill too soon", "Coverage check", "Prior authorization"]),
      );
      if (chance(0.31)) return;
    }
    if (chance(0.028)) event("Reversal", event("Paid"), "Rebill");
    event("Paid");
    used[y] = true;
    if (group === "glp1") glpUsed[y] = true;
    if (cls === "Lipids") coverage[y].push([day, days * multiplier]);
  }
  for (const drug of scripts) {
    const glp = drug[1] === "GLP-1";
    const mail = drug[6] === 30 && chance(0.22);
    const channel =
      drug[2] === "Specialty" ? "Specialty" : mail ? "Mail" : "Retail";
    let day = cutoffs[entry] + n(drug[6]) + (mail ? n(60) : 0);
    if (!glp && entry === 0 && chance(0.051)) day += 100 + n(530);
    if (glp && chance(0.47)) day += 152 + n(518);
    const switchDay = chance(0.55) ? 456 + n(150) : Infinity;
    let refill = 0;
    while (day < cutoffs[exit]) {
      const converted = drug[1] === "Adalimumab" && day >= switchDay;
      fill(
        day,
        converted
          ? ["Hyrimoz 40mg", "Adalimumab", "Specialty", 1550, 0.05, 2, 28]
          : drug,
        channel,
        refill++,
      );
      day +=
        drug[6] * (mail ? 3 : 1) + n(4) + (chance(adherence) ? 0 : 7 + n(40));
      if (glp && chance(0.019)) break;
    }
  }
  for (let m = entry; m < exit; m++) {
    const season = [
      1.5, 1.35, 1.15, 1, 0.89, 0.72, 0.69, 0.78, 0.99, 1.12, 1.28, 1.48,
    ][m % 12];
    if (chance(season * (adult ? 0.146 : 0.195))) {
      const [name, cls, price, qty, days] = pick(adult ? acute : pediatric);
      fill(
        cutoffs[m] + n(cutoffs[m + 1] - cutoffs[m]),
        [name, cls, "Generic", price, 0, qty, days],
        "Retail",
        0,
      );
    }
  }
  for (const y of [0, 1]) {
    if (used[y]) years[y].users++;
    if (glpUsed[y]) years[y].glpUsers++;
    if (coverage[y].length >= 2) {
      const end = cutoffs[Math.min(exit, (y + 1) * 12)];
      const first = coverage[y][0][0];
      if (end - first >= 90) {
        let last = first;
        years[y].maintenanceUsers++;
        years[y].pdcWindow += end - first;
        for (const [day, supply] of coverage[y]) {
          const from = Math.max(day, last);
          last = Math.min(end, from + supply);
          years[y].pdcDays += last - from;
        }
      }
    }
    if (entry < (y + 1) * 12 && exit > y * 12) costs[y].push(spend[y]);
  }
}
months.forEach((_, i) => flush(i));
writeFileSync(dir + "members.csv", members.join("\n") + "\n");
for (const [i, y] of years.entries()) {
  y.top1 = costs[i]
    .sort((a, b) => b - a)
    .slice(0, Math.ceil(costs[i].length / 100))
    .reduce((a, b) => a + b, 0);
  y.eligible = costs[i].length;
  console.log(
    i + 2023,
    y.events,
    y.fills,
    y.users,
    "plan PMPM",
    y.net / y.lives / 100,
    "total",
    (y.plan + y.memberPaid - y.received) / y.lives / 100,
    "GDR",
    y.generic / y.traditional,
    "spec",
    (y.specialty + y.biosimilar) / y.net,
    "glp",
    y.glp1 / 100,
    "rebate",
    y.rebate / 100,
    "days",
    y.days,
  );
}
const result = JSON.stringify({ months, years }, null, 2) + "\n";
if (
  process.argv.includes("--check") &&
  result !== readFileSync("src/lib/experience.json", "utf8")
)
  throw Error("Rebuild and commit experience.json");
writeFileSync("src/lib/experience.json", result);
for (const year of [2023, 2024]) {
  const csv = files
    .filter((f) => f.includes(String(year)))
    .map((f, i) => readFileSync(f, "utf8").slice(i ? header.length + 1 : 0))
    .join("");
  writeFileSync(dir + year + ".csv.gz", gzipSync(csv, { level: 3 }));
}
