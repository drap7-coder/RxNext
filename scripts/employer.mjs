import { header, population, replacements } from "../src/lib/claims/synthetic.mjs";
import { baseline, price as adjudicate, rejectReason, tiers, accumulator, replay } from "../src/lib/claims/contract.ts";
import assert from "node:assert/strict";
const tape = [];
// Reproducible fictional pharmacy experience, no source files or external services.
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
const dir = "public/experience/";
mkdirSync(dir, { recursive: true });
// Replicate mode exercises population sensitivity without replacing the demo.
const replicate = process.argv.includes("--replicate");
let seed = replicate ? Number(process.argv.at(-1)) : 437291;
if (!Number.isSafeInteger(seed)) throw Error("Supply an integer seed");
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
const members = [
  "member,family,relationship,ageAtEntry,sex,firstMonth,lastMonth",
];
const files = months.map((m) => dir + m.month + ".csv.gz");
// Keep raw chunks out of public, even during generation.
const chunks = months.map(() => [Buffer.from(header + "\n")]);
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
  ["pravastatin 40mg", "Lipids", 13],
  ["simvastatin 20mg", "Lipids", 11],
  ["metoprolol ER 50mg", "Blood pressure", 16],
  ["valsartan 80mg", "Blood pressure", 21],
  ["venlafaxine ER 75mg", "Mental health", 20],
  ["buspirone 10mg", "Mental health", 14, 60],
  ["glipizide ER 5mg", "Diabetes", 12],
  ["pioglitazone 15mg", "Diabetes", 15],
  ["pantoprazole 40mg", "GI", 14],
  ["famotidine 20mg", "GI", 12],
  ["meloxicam 15mg", "Pain", 11],
  ["celecoxib 100mg", "Pain", 32, 60],
  ["lamotrigine 100mg", "Neurology", 23],
  ["pregabalin 75mg", "Neurology", 41, 60],
  ["allopurinol 100mg", "Gout", 12],
  ["hydroxychloroquine 200mg", "Inflammation", 35, 60],
  ["valacyclovir 500mg", "Antiviral", 26],
  ["fexofenadine 180mg", "Allergy", 19],
  ["methylphenidate ER 18mg", "ADHD", 78],
  ["atomoxetine 40mg", "ADHD", 45],
  ["latanoprost 0.005%", "Ophthalmic", 23, 1],
  ["dorzolamide 2%", "Ophthalmic", 38, 1],
  ["sumatriptan 50mg", "Migraine", 19, 9],
  ["oxybutynin ER 5mg", "Urology", 16],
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
  ["Xarelto 20mg", "Cardiology", 545],
  ["Entresto 49/51mg", "Cardiology", 640, 60],
  ["Aimovig 140mg", "Migraine", 690, 1],
  ["Ubrelvy 100mg", "Migraine", 945, 10],
  ["Myrbetriq 50mg", "Urology", 435],
  ["Restasis 0.05%", "Ophthalmic", 590, 60],
  ["Symbicort 160/4.5mcg", "Respiratory", 315, 1],
  ["Breztri Aerosphere", "Respiratory", 595, 1],
  ["Trintellix 10mg", "Mental health", 485],
  ["Vraylar 1.5mg", "Mental health", 1350],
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
  ["Skyrizi 150mg", "Dermatology", 18800, 1, 84, 0.31],
  ["Stelara 90mg", "Inflammation", 23100, 1, 56, 0.37],
  ["Cosentyx 300mg", "Dermatology", 6730, 2, 28, 0.32],
  ["Taltz 80mg", "Dermatology", 6770, 1, 28, 0.34],
  ["Kesimpta 20mg", "Neurology", 7500, 1, 28, 0.22],
  ["Tecfidera 240mg", "Neurology", 7200, 60, 30, 0.36],
  ["Xolair 150mg", "Respiratory", 2750, 2, 28, 0.14],
  ["Fasenra 30mg", "Respiratory", 5280, 1, 56, 0.17],
  ["Dovato 50/300mg", "HIV", 2760, 30, 30, 0.08],
  ["Genvoya combination", "HIV", 3600, 30, 30, 0.12],
  ["Tagrisso 80mg", "Oncology", 16000, 30, 30, 0.04],
  ["Verzenio 150mg", "Oncology", 14200, 56, 28, 0.07],
  ["Repatha 140mg", "Lipids", 550, 2, 28, 0.27],
  ["Praluent 75mg", "Lipids", 560, 2, 28, 0.24],
  ["Xeljanz XR 11mg", "Inflammation", 5420, 30, 30, 0.25],
];
// Product economics are synthetic. Avoid a uniform discount for all brands.
const discounts = [
  0.49, 0.25, 0.48, 0.49, 0.46, 0.39, 0.55, 0.32, 0.31, 0.35, 0.49, 0.29, 0.34,
  0.44, 0.54, 0.42, 0.36, 0.24,
];
const specialtyWeights = [
  15, 7, 6, 7, 7, 2, 1, 7, 6, 6, 4, 3, 1, 5, 3, 3, 2, 1, 1, 6, 3, 4,
];
const specialtyPool = special.flatMap((row, j) =>
  Array(2 * specialtyWeights[j] - (j === 6 ? 1 : 0)).fill(row),
);
const start = Date.UTC(2023, 0, 1);
const date = (i) => new Date(start + i * 86400000).toISOString().slice(0, 10);
const dates = Array.from({ length: 731 }, (_, i) => date(i));
const cutoffs = Array.from(
  { length: 25 },
  (_, i) => (Date.UTC(2023, i) - start) / 86400000,
);
let sequence = 0;
function flush(m) {
  chunks[m].push(Buffer.from(buffers[m].join("")));
  buffers[m] = [];
}
assert.equal(population.monthly % 4, 0);
assert.equal(replacements % 4, 0);
let parent = 0;
for (let i = 0; i < population.distinct; i++) {
  const id = "M" + String(i + 1).padStart(5, "0");
  const family = Math.floor(i / 4);
  const role = ["Employee", "Employee", "Spouse", "Dependent"][i % 4];
  if (i % 4 === 1) parent = 23 + n(42);
  const age =
    role === "Dependent"
      ? n(Math.min(24, parent - 17))
      : role === "Spouse"
        ? Math.min(64, Math.max(20, parent + n(15) - 7))
        : i % 4 === 1
          ? parent
          : 22 + n(43);
  const sex = chance(0.51) ? "F" : "M";
  const entry = i >= population.monthly ? 1 + (Math.floor((i - population.monthly) / 4) % 23) : 0;
  const exit = i < replacements ? 1 + (family % 23) : 24;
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
  const acuteRate =
    (adult ? 0.139 : 0.177) * (risk < 0.35 ? 0.12 : risk < 0.7 ? 0.85 : 1.94);
  const number = adult
    ? Math.min(
        6,
        Math.floor(
          (age < 35 ? 0.79 : age < 50 ? 1.34 : 2.28) * -Math.log(1 - risk) +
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
  if (adult && chance((0.103 + (age > 50 ? 0.048 : 0)) * (0.35 + 1.3 * risk))) {
    const [name, cls, price, qty = 30] = pick(brand);
    scripts.push([
      name,
      cls,
      "Brand",
      price,
      discounts[brand.findIndex((row) => row[0] === name)],
      qty,
      30,
    ]);
  }
  if (
    adult &&
    !scripts.some((d) => d[0].startsWith("Januvia")) &&
    chance(0.061 * (0.45 + 1.1 * risk))
  ) {
    const weight = chance(0.36);
    scripts.push([
      weight
        ? "Wegovy 2.4mg"
        : pick([
            "Ozempic 1mg",
            "Trulicity 1.5mg",
            "Ozempic 1mg",
            "Mounjaro 5mg",
          ]),
      "GLP-1",
      "Brand",
      weight ? 1290 : 924,
      weight ? 0.4 : 0.46,
      weight ? 4 : 1,
      28,
    ]);
  }
  if (adult && chance(0.0138)) {
    const [name, cls, price, qty, days = 28, rate] = pick(specialtyPool);
    const fallback = [0.16, 0.09, 0.29, 0.4, 0.28, 0.04, 0.01];
    scripts.push([
      name,
      cls,
      "Specialty",
      price,
      rate ?? fallback[special.findIndex((row) => row[0] === name)],
      qty,
      days,
    ]);
  } else if (adult && chance(0.0037))
    scripts.push(["Humira 40mg", "Adalimumab", "Specialty", 6750, 0.54, 2, 28]);
  function extendedSupply(channel, days, qty, cls) {
    return (
      channel === "Mail" ||
      (channel === "Retail" &&
        days === 30 &&
        qty >= 30 &&
        cls !== "ADHD" &&
        i % 10 === 0)
    );
  }
  // Collect first, then apply calendar-year accumulators in service order.
  const requests = [], accounts = [accumulator(), accumulator()];
  let first2024 = true;
  function fill(day, drug, channel, refill) {
    const variance = 0.94 + 0.12 * random();
    const exception = chance(drug[2] === "Generic" ? 0.039 : 0.13) ? n(3) : -1;
    const abandoned = exception >= 0 && chance(0.31);
    const rebill = !abandoned && chance(0.028);
    requests.push({day, drug, channel, refill, variance, exception, abandoned, rebill});
  }
  function processRequest({day, drug, channel, refill, variance, exception, abandoned, rebill}) {
    const [name, cls, type, base, discount, quantity, days] = drug;
    const price = name === "Mounjaro 5mg" ? 1005 : base;
    const qty =
      name === "Trulicity 1.5mg" || name === "Mounjaro 5mg" ? 4 : quantity;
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
    const multiplier = extendedSupply(channel, days, qty, cls) ? 3 : 1;
    const tier = type === "Generic" ? 0 : type === "Specialty" ? 3 :
      /^(Wegovy|Breo|Januvia|Myrbetriq|Symbicort|Vraylar)/.test(name) ? 2 : 1;
    const supply = days * multiplier;
    const lane = channel === "Specialty" ? 3 : channel === "Mail" ? 2 : supply >= 84 ? 1 : 0;
    const flags = tier | (lane << 2) | (network !== "Preferred" ? 16 : 0) |
      (m >= 18 && type === "Brand" ? 32 : 0);
    // Synthetic catalog AWP and lesser-of ceiling are independent of the editable discounts.
    const unit = price * 100 * multiplier * (y ? [0.985,1.05,1.05,1.032][tier] : 1);
    const awp = cents(unit * [5.8,1.24,1.24,1.2][tier]);
    const ceiling = cents(unit * variance * (tier === 0 ? 1 : 1.07));
    const bps = cents(discount * 10000);
    const requiresPA = tier === 3 || cls === "GLP-1";
    const limit = lane === 0 ? 30 : 90;
    const eligible = m >= entry && m < exit;
    const missing = requiresPA && exception === 2;
    const submitted = exception === 1 ? limit + 1 : supply;
    const rejection = rejectReason(eligible, requiresPA, !missing, submitted, limit,
      exception !== 0 && !(exception === 2 && !requiresPA));
    const account = accounts[y];
    const trial = {...account};
    const {ingredient,fee,memberPaid,plan,earned,received,admin,net,deductible} =
      adjudicate(baseline, trial, flags, awp, ceiling, bps);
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
      if (!replicate)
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
            sign ? supply : submitted,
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
            tiers[tier], awp, ceiling, sign * deductible,
            requiresPA ? (!sign && missing ? "Missing" : "Approved") : "Exempt", bps,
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
    if (rejection) {
      event("Rejected", "", rejection);
      // Resubmit only after correcting supply, coverage or authorization.
      if (abandoned || rejectReason(eligible, requiresPA, true, supply, limit, true)) return;
    }
    if (rebill) event("Reversal", event("Paid"), "Rebill");
    // A paid/reversed pair nets to zero. Commit only the final payment.
    accounts[y] = trial;
    if (y && !replicate) {
      tape.push(flags | (first2024 ? 64 : 0), awp, ceiling, bps);
      first2024 = false;
    }
    event("Paid");
    used[y] = true;
    if (group === "glp1") glpUsed[y] = true;
    if (cls === "Lipids" && type === "Generic")
      coverage[y].push([day, days * multiplier]);
  }
  for (const drug of scripts) {
    const glp = drug[1] === "GLP-1";
    const mail =
      drug[2] !== "Specialty" &&
      drug[6] === 30 &&
      drug[1] !== "ADHD" &&
      chance(0.19);
    const channel =
      drug[2] === "Specialty" ? "Specialty" : mail ? "Mail" : "Retail";
    const extended = extendedSupply(channel, drug[6], drug[5], drug[1]);
    let day = cutoffs[entry] + n(drug[6] * (extended ? 3 : 1));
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
        drug[6] * (extended ? 3 : 1) +
        n(4) +
        (chance(adherence) ? 0 : 7 + n(40));
      if (glp && chance(0.024)) break;
    }
  }
  for (let m = entry; m < exit; m++) {
    const season = [
      1.5, 1.35, 1.15, 1, 0.89, 0.72, 0.69, 0.78, 0.99, 1.12, 1.28, 1.48,
    ][m % 12];
    if (chance(season * acuteRate)) {
      const [name, cls, price, qty, days] = pick(adult ? acute : pediatric);
      fill(
        cutoffs[m] + n(cutoffs[m + 1] - cutoffs[m]),
        [name, cls, "Generic", price, 0, qty, days],
        "Retail",
        0,
      );
    }
  }
  requests.sort((a,b) => a.day - b.day).forEach(processRequest);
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
if (!replicate) files.forEach((file, i) => {
  flush(i);
  writeFileSync(file, gzipSync(Buffer.concat(chunks[i])));
  chunks[i] = [];
});
assert(months.every(m => m.lives === population.monthly));
if (!replicate) writeFileSync(dir + "members.csv", members.join("\n") + "\n");
for (const [i, y] of years.entries()) {
  y.top1 = costs[i]
    .sort((a, b) => b - a)
    .slice(0, Math.ceil(costs[i].length / 100))
    .reduce((a, b) => a + b, 0);
  y.eligible = costs[i].length;
  if (!replicate)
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
if (replicate) {
  console.log(JSON.stringify(years));
  process.exit(0);
}
const binary = Uint32Array.from(tape);
const check = replay(binary, baseline);
assert.equal(tape.length, years[1].fills * 4);
for (const key of ["net","memberPaid","ingredient","fee","admin","earned","received"])
  assert.equal(check[key], years[1][key], key);
writeFileSync(dir+"cb23.bin", binary);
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
    .map((f, i) => gunzipSync(readFileSync(f)).toString("utf8").slice(i ? header.length + 1 : 0))
    .join("");
  writeFileSync(dir + year + ".csv.gz", gzipSync(csv, { level: 3 }));
}
