import { signedPercent } from "@/lib/metric-tone";
import { pct } from "@/lib/format";
import pressure from "./pressure.json";
import { current, prior } from "./employer";
export const [oldMix, mix] = pressure;
export const floors = {
  Retail: 196.26,
  Retail90: 577.25,
  Mail: 588.79,
  Specialty: 1731.75,
};
export const channels = Object.keys(floors) as (keyof typeof floors)[];
export function settlement(
  pool: { fills: number; earned: number; received: number },
  floor: number,
) {
  const minimum = Math.round(floor * 100) * pool.fills;
  const short = Math.max(0, minimum - pool.earned);
  return {
    minimum,
    short,
    balance: Math.max(0, Math.max(minimum, pool.earned) - pool.received),
  };
}

const usd = (n: number) => "$" + (n / 100).toFixed(2);
const kent =
  "https://www-s3-live.kent.edu/s3fs-root/s3fs-public/file/RFP%202003%20-Kent%20State%202023%20Annual%20Business%20review.pdf?VersionId=xK8nObSUq3iWhj8vpwrKp3iIOmVHzmuP";
const proact =
  "https://7006190.fs1.hubspotusercontent-na1.net/hubfs/7006190/DTR/Drug%20Trend%20Report%202025.pdf#page=19";
const kff =
  "https://www.healthsystemtracker.org/spending/who-is-most-likely-to-have-high-prescription-drug-costs/";
const price =
  "https://www.kff.org/health-costs/drugs-used-for-weight-loss-could-cost-americans-much-more-than-people-in-peer-countries/";
const hcci =
  "https://healthcostinstitute.org/wp-content/uploads/images/pdfs/HCCI_2022_Health_Care_Cost_and_Utilization_Report.pdf#page=28";
const milliman =
  "https://media.milliman.com/v1/media/edge/images/millimaninc5660-milliman6442-prod27d5-0001/media/Milliman/PDFs/2024-Articles/5-20-24_MMI-Milliman-Medical-Index_2024.pdf#page=9";
const gross = current.ingredient + current.fee;
const avg = (p: { ingredient: number; fills: number }) =>
  p.ingredient / p.fills;
export const comparison = [
  [
    "2024 received rebates / gross",
    pct(current.received / gross),
    "29–32% projected",
    "Milliman ’24",
    milliman,
  ],
  [
    "2024 specialty fills",
    pct(current.channels.Specialty.fills / current.fills),
    "1.16%",
    "ProAct ’24",
    proact,
  ],
  [
    "2023 monthly specialty users / enrolled",
    pct(oldMix.specialtyMonths / prior.lives),
    "1.1% employer",
    "CVS / Kent State ’23",
    kent,
  ],
  [
    "2023 specialty share · gross",
    pct(oldMix.classes.Specialty.gross / (prior.ingredient + prior.fee)),
    "48.6% employer",
    "CVS / Kent State ’23",
    kent,
  ],
  [
    "2023 days supplied PMPM",
    (prior.days / prior.lives).toFixed(2),
    "35.08 employer",
    "CVS / Kent State ’23",
    kent,
  ],
  [
    "2023 Ozempic ingredient / 28 days",
    usd(avg(oldMix.prices["Ozempic 1mg"])),
    "$936 list",
    "KFF ’23",
    price,
  ],
  [
    "2023 Wegovy ingredient / 28 days",
    usd(avg(oldMix.prices["Wegovy 2.4mg"])),
    "$1,349 list",
    "KFF ’23",
    price,
  ],
  ...(["Brand", "Generic", "Specialty"] as const).map((k, i) => [
    k + " ingredient per fill · trend",
    signedPercent(100 * (avg(mix.classes[k]) / avg(oldMix.classes[k]) - 1)),
    ["13.7%", "0.6%", "−0.33%"][i],
    "ProAct ’24",
    proact,
  ]),
  [
    "2024 brand incl. specialty · days",
    pct(mix.brandDays / current.days),
    "14%",
    "HCCI ’22",
    hcci,
  ],
  [
    "2024 brand incl. specialty · gross",
    pct(mix.brandCost / gross),
    "86%",
    "HCCI ’22",
    hcci,
  ],
  ...["1,000", "2,000", "5,000", "10,000"].map((k, i) => [
    "2024 eligible with ≥ $" + k + " gross",
    pct(mix.thresholds[i] / current.eligible),
    ["14%", "9%", "4%", "2%"][i],
    "Peterson–KFF ’18",
    kff,
  ]),
  [
    "2024 top five products · gross",
    pct(mix.topFiveGross / gross),
    "13%",
    "Peterson–KFF ’17",
    "https://www.healthsystemtracker.org/spending/how-does-prescription-drug-spending-and-use-compare-across-large-employer-plans-medicare-part-d-and-medicaid/",
  ],
];
