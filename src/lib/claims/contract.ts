// Summit / Clear Brook Rx, synthetic contract CB-23. Currency inputs in dollars.
// Adjudication and replay share this implementation. All ledger results are cents.
export const baseline = {
  genericDiscount: 82, brandDiscount: 18, specialtyDiscount: 16,
  mailExtra: 3, networkPenalty: 1.5,
  retailFee: 1.35, mailFee: 0.5, specialtyFee: 3.5, admin: 1.75,
  genericCopay: 9, brandCopay: 42, nonpreferredCopay: 75,
  specialtyPercent: 20, specialtyCap: 125, extendedFactor: 2.5,
  deductible: 75, maximum: 2000, passThrough: 100,
  retailFloor: 195, extendedFloor: 575, mailFloor: 585, specialtyFloor: 1700,
};
export type Terms = typeof baseline;
// One-member reconciliation case. Gross, plan paid and net must all match.
export const controlTerms: Terms = {
  ...baseline,
  genericDiscount: 0, brandDiscount: 0, specialtyDiscount: 0, mailExtra: 0, networkPenalty: 0,
  retailFee: 0, mailFee: 0, specialtyFee: 0, admin: 0,
  genericCopay: 0, brandCopay: 0, nonpreferredCopay: 0, specialtyPercent: 0, deductible: 0,
  retailFloor: 0, extendedFloor: 0, mailFloor: 0, specialtyFloor: 0,
};
export const buckets = ["Retail", "Retail90", "Mail", "Specialty"] as const;
export const floorKeys = ["retailFloor","extendedFloor","mailFloor","specialtyFloor"] as const;
export const tiers = ["Generic","Preferred brand","Nonpreferred brand","Specialty"];
export const accumulator = () => ({ deductible: 0, paid: 0 });
const cents = (dollars: number) => Math.round(dollars * 100);

export function rejectReason(eligible: boolean, paRequired: boolean, authorized: boolean,
  supply: number, limit: number, validCoverage: boolean) {
  if (!eligible || !validCoverage) return "Coverage check";
  if (supply > limit) return "Days supply limit";
  if (paRequired && !authorized) return "Prior authorization";
  return "";
}

// Four words per final fill. Flags encode tier, channel, network, receipt period
// and start of a new member. No member identifiers needed in the replay asset.
export function price(t: Terms, acc: ReturnType<typeof accumulator>, flags: number,
  awp: number, ceiling: number, rebateBps: number) {
  const tier = flags & 3, channel = (flags >> 2) & 3;
  const discount = (tier === 0 ? t.genericDiscount : tier === 3 ? t.specialtyDiscount : t.brandDiscount)
    + (channel === 2 ? t.mailExtra : 0) - (flags & 16 ? t.networkPenalty : 0);
  const ingredient = Math.min(ceiling, Math.round(awp * (10000 - Math.max(0, Math.min(10000, cents(discount)))) / 10000));
  const fee = cents(channel === 3 ? t.specialtyFee : channel === 2 ? t.mailFee : t.retailFee);
  const allowed = ingredient + fee;
  const remaining = Math.max(0, cents(t.maximum) - acc.paid);
  const deductible = tier === 0 ? 0 : Math.min(allowed, remaining, Math.max(0, cents(t.deductible) - acc.deductible));
  const copay = tier === 3
    ? Math.min(cents(t.specialtyCap), Math.round((allowed - deductible) * cents(t.specialtyPercent) / 10000))
    : cents((tier === 0 ? t.genericCopay : tier === 1 ? t.brandCopay : t.nonpreferredCopay)
      * (channel === 1 || channel === 2 ? t.extendedFactor : 1));
  const memberPaid = Math.min(remaining, allowed, deductible + copay);
  acc.paid += memberPaid;
  acc.deductible += deductible;
  const plan = allowed - memberPaid;
  const earned = Math.round(Math.round(ingredient * rebateBps / 10000) * cents(t.passThrough) / 10000);
  const received = flags & 32 ? Math.round(earned * 964 / 1000) : earned;
  const admin = cents(t.admin);
  return { ingredient, fee, memberPaid, plan, earned, received, admin, net: plan + admin - received, deductible };
}

export function settlement(pool:{fills:number; earned:number; received:number}, floor:number) {
  const minimum = pool.fills * cents(floor);
  const short = Math.max(0, minimum - pool.earned);
  return { minimum, short, balance:Math.max(0,pool.earned + short - pool.received) };
}

export function replay(data: Uint32Array, t: Terms) {
  if (!data.length || data.length % 4 || !(data[0] & 64)) throw Error("Incomplete replay");
  const pools = buckets.map(() => ({fills:0, earned:0, received:0}));
  let acc = accumulator();
  const total = { net:0, memberPaid:0, ingredient:0, fee:0, admin:0, earned:0, received:0, deductible:0 };
  for (let i=0; i<data.length; i+=4) {
    const flags = data[i];
    if (flags & 64) acc = accumulator();
    const row = price(t, acc, flags, data[i+1], data[i+2], data[i+3]);
    total.net += row.net;
    total.memberPaid += row.memberPaid;
    total.ingredient += row.ingredient;
    total.fee += row.fee;
    total.admin += row.admin;
    total.earned += row.earned;
    total.received += row.received;
    total.deductible += row.deductible;
    if (flags & 3) {
      const pool = pools[(flags >> 2) & 3];
      pool.fills++;
      pool.earned += row.earned;
      pool.received += row.received;
    }
  }
  const groups = pools.map((pool,i) => ({...pool,...settlement(pool,t[floorKeys[i]])}));
  const balance = groups.reduce((n,g)=>n+g.balance,0);
  return {...total, groups, balance, settled:total.net - balance};
}
