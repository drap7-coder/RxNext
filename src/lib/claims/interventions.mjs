// Pure, deterministic screens shared by the build, claim viewer and CSV export.
// All quotes are fictional, after credits. Member payments and volume stay fixed.
import { field as f } from "./synthetic.mjs";

export const offers = {
  glp1: { name:"GLP-1 pricing", owner:"Clinical strategy", code:"OPP-2094",
    basis:"10% off net drug cost on approved brand GLP-1 fills. Keep the same product, days supplied and patient payment.",
    check:"Verify the price, coverage and continuity for new and continuing users. Review refill gaps before any change.",
    measure:"Track net cost per fill, persistence and access." },
  biosimilar: { name:"Biosimilar conversion", owner:"Formulary", code:"OPP-2071",
    basis:"Screen approved 28-day Humira 40mg fills of two units against a fictional Hyrimoz quote of $1,550 after credits, before member payment and administration.",
    check:"Confirm product, prescriber approval, transition support and net terms. Claims alone cannot determine substitution eligibility.",
    measure:"Track accepted conversions, continuity and net cost per course." },
  specialty: { name:"Specialty channel pricing", owner:"Network strategy", code:"OPP-2088",
    basis:"5% off net drug cost through a fictional alternate specialty pharmacy for the same approved product and supply. Excludes adalimumab.",
    check:"Confirm distribution rights, cold chain, provider access and network terms.",
    measure:"Track cost per treated member and missed fills." },
  other: { name:"Brand price review", owner:"Pharmacy strategy", code:"OPP-2095",
    basis:"6% off net drug cost for the same non-specialty brand, outside GLP-1. Keep days supplied and member costs fixed.",
    check:"Check the net quote against product exclusions and formulary terms.",
    measure:"Track net cost per day and product mix." },
  generic: { name:"Generic conversion", owner:"Formulary", code:"OPP-2096",
    basis:"Screen Restasis 0.05% brand fills against a fictional equivalent quote of $95 per 60 units after credits, before member payment and administration.",
    check:"Validate exact strength, form, quantity, substitution eligibility and exceptions with the clinical team before counting any conversion.",
    measure:"Track conversion rate, net cost and exceptions." },
  network: { name:"Preferred pharmacy routing", owner:"Network strategy", code:"OPP-2097",
    basis:"Price outside-preferred retail fills at a fictional preferred pharmacy offering 12% less on the same net drug cost, product and quantity.",
    check:"Confirm local access, capacity and final pharmacy pricing. Preserve member cost sharing.",
    measure:"Track completed transfers, travel distance and refill continuity." },
  contract: { name:"PBM administration fee", owner:"Procurement", code:"OPP-2098",
    basis:"Reduce administration by $0.50 per net fill, limited to the actual fee. Only fills without a better offer are counted here.",
    check:"Verify eligible claims, implementation costs and the fee schedule. Compare the full contract separately in Analytics.",
    measure:"Track invoiced administration fees per paid fill." },
};

// Compare alternatives in cents. An offer cannot charge a member more or
// create a negative drug price. Stable order resolves ties before aggregation.
export function bestOffer(c) {
  if (c[f.complianceStatus] !== "Matched") return;
  const net = +c[f.net], admin = +c[f.admin], base = net - admin;
  const member = +c[f.memberPaid], qty = +c[f.quantity], supply = +c[f.days];
  if (c[f.status] !== "Paid" || supply <= 0 || qty <= 0 || net <= 0 ||
      !["Approved","Exempt"].includes(c[f.pa])) return;
  let saving = 0, id = "", candidates = 0;
  function bid(key, cents) {
    if (cents <= 0 || cents > net) return;
    candidates++;
    if (cents > saving) { id = key; saving = cents; }
  }
  const approved = c[f.pa] === "Approved";
  const group = c[f.group], brand = c[f.type] === "Brand";
  if (approved && brand && group === "glp1") bid("glp1", Math.round(base * 10 / 100));
  if (group === "other" && brand) {
    bid("other", Math.round(base * 6 / 100));
    if (c[f.drug] === "Restasis 0.05%" && qty % 60 === 0)
      bid("generic", base - Math.max(0, 9500 * qty / 60 - member));
  }
  if (approved && group === "biosimilar" && c[f.drug] === "Humira 40mg" && qty === 2 && supply === 28)
    bid("biosimilar", base - Math.max(0, 155000 - member));
  if (approved && group === "specialty" && c[f.channel] === "Specialty")
    bid("specialty", Math.round(base * 5 / 100));
  if (c[f.network] === "Outside preferred" && c[f.channel] === "Retail")
    bid("network", Math.round(base * 12 / 100));
  bid("contract", Math.min(50, admin));
  if (id) return { id, current:net, alternative:net-saving, saving, candidates };
}

/** @param {string[]} lines validated synthetic rows for one service month */
export function screenClaims(lines) {
  const paid = new Map();
  for (const line of lines) {
    const c = line.split(",");
    if (c[f.status] === "Paid") {
      if (paid.has(c[f.id])) throw Error("Duplicate claim");
      paid.set(c[f.id], c);
    } else if (c[f.status] === "Reversal") {
      const original = paid.get(c[f.original]);
      if (!original || original[f.member] !== c[f.member] || +original[f.net] !== -Number(c[f.net]))
        throw Error("Unmatched reversal");
      paid.delete(c[f.original]);
    }
  }
  const rows = [];
  for (const c of paid.values()) {
    const offer = bestOffer(c);
    if (offer) rows.push({ ...offer, claim:c[f.id], member:c[f.member], date:c[f.date],
      product:c[f.drug], days:+c[f.days], refill:+c[f.refill], channel:c[f.channel] });
  }
  return { fills:paid.size, rows };
}
