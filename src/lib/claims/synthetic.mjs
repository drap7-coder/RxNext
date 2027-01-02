// Strict contract for the generator's unquoted CSV only. Never accept uploads here.
// Two-year roster. Each exiting family is replaced in the same month.
export const population = Object.freeze({distinct: 25000, monthly: 23000});
export const replacements = population.distinct - population.monthly;
export const auditHeader = "copay,coinsurance,contractDiscountPct,effectiveDiscountPct,expectedIngredient,expectedRebate,pricingVariance,complianceStatus";
export const header = "id,member,date,status,original,drug,class,group,channel,network,quantity,days,ingredient,fee,memberPaid,plan,earned,received,admin,net,refill,reason,type,pharmacy,rx,tier,awp,ceiling,deductible,pa,rebateBps,"+auditHeader;
const columns = header.split(",");
export const field = Object.fromEntries(columns.map((name, i) => [name, i]));

export const controlMember = "T00001";
/** @param {string} member @param {boolean|"audit"} [control] */
export function bucket(member, control = false) {
  if (control==="audit") {
    if (!/^A0000[12]$/.test(member)) throw Error("Invalid audit employer member");
    return 0;
  }
  if (control) {
    if (member !== controlMember) throw Error("Invalid test employer member");
    return 0;
  }
  if (!/^M\d{5}$/.test(member) || +member.slice(1) < 1 || +member.slice(1) > population.distinct)
    throw Error("Invalid synthetic member");
  return +member.slice(1) % 256;
}

/** @param {string} text @param {string} [expectedMonth] @param {boolean|"audit"} [control] @returns {string[]} */
export function parseFile(text, expectedMonth, control = false) {
  const lines = text.replaceAll("\r\n", "\n").replace(/\n$/, "").split("\n");
  if (lines.shift() !== header || !lines.length) throw Error("Unexpected synthetic schema");
  const ids = new Set();
  for (const line of lines) {
    const c = line.split(",");
    const [id, member, date, status] = c;
    const cents = c.slice(field.ingredient, field.net + 1);
    const [ingredient, fee, paid, plan, earned, received, admin, net] = cents.map(Number);
    if (c.length !== columns.length || !["Generic","Preferred brand","Nonpreferred brand","Specialty"].includes(c[field.tier]) ||
        !["Required","Approved","Missing","Exempt"].includes(c[field.pa]) ||
        [field.awp,field.ceiling,field.rebateBps].some(i=>!/^\d+$/.test(c[i])) ||
        !/^-?\d+$/.test(c[field.deductible]) || Math.abs(+c[field.deductible]) > Math.abs(paid) || +c[field.rebateBps] > 10000 || /["\r]/.test(line) ||
        !/^R[1-9]\d*$/.test(id) || ids.has(id) ||
        !/^202[34]-\d\d-\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10) !== date ||
        (expectedMonth && date.slice(0,7) !== expectedMonth) ||
        !["Paid", "Rejected", "Reversal"].includes(status) ||
        cents.some(x => !/^-?\d+$/.test(x) || !Number.isSafeInteger(+x)) ||
        (status === "Rejected" && cents.some(x => +x !== 0)) ||
        ingredient + fee - paid !== plan || earned !== received || plan - received + admin !== net)
      throw Error("Invalid synthetic event");
    if (pricingAudit(c,control).some((v,i)=>String(v)!==c[field.copay+i]))
      throw Error("Invalid pricing reconciliation");
    bucket(member, control);
    ids.add(id);
  }
  return lines;
}

// Identical categories for annual summaries and exact CSV drilldowns.
export function dimension(row, key) {
  if (key === "lane") return row[field.channel] === "Retail"
    ? (+row[field.days] >= 84 ? "Retail 90" : "Retail 30") : row[field.channel];
  return row[field[key]];
}

// Independent readback of the published CB-23 and AT-24 schedules. No call
// to the adjudicator and no reliance on which rows the fixture perturbs.
// Money is signed cents. Discount columns use percentage points, not bps.
/** @param {boolean|"audit"} [source] */
export function pricingAudit(r, source=false) {
  const f=field;
  const sign=r[f.status]==="Rejected"?0:r[f.status]==="Reversal"?-1:1;
  const specialty=r[f.tier]==="Specialty";
  const exempt=source===true;
  const mail=r[f.channel]==="Mail";
  const discount=exempt ? 0 : (specialty?1600:r[f.tier]==="Generic"?8200:1800)
    + (mail?300:0) - (r[f.network]==="Preferred"?0:150);
  const awp=+r[f.awp], billed=+r[f.ingredient];
  const expectedIngredient=sign*Math.min(+r[f.ceiling],Math.round(awp*(10000-discount)/10000));
  // AT-24 fixes its rates independently of the billed product credit.
  const rebateRate=exempt?0:source==="audit"?(specialty?4500:2000):+r[f.rebateBps];
  const expectedRebate=sign*Math.round(Math.abs(expectedIngredient)*rebateRate/10000);
  const memberCost=+r[f.memberPaid]-Number(r[f.deductible]);
  const dispensing=exempt?0:sign*(specialty?350:mail?50:135);
  const admin=exempt?0:sign*175;
  const expectedNet=expectedIngredient+dispensing+admin-r[f.memberPaid]-expectedRebate;
  const issues=[];
  if (billed!==expectedIngredient) issues.push("Ingredient");
  if (+r[f.received]!==expectedRebate) issues.push("Rebate");
  if (+r[f.fee]!==dispensing || +r[f.admin]!==admin) issues.push("Fees");
  const status=sign===0?"Rejected":sign<0?"Reversal":issues.length?issues.join(" + ")+" variance":"Matched";
  const effective=sign && awp ? Math.round((awp-Math.abs(billed))*10000/awp)/100 : "";
  return [specialty?0:memberCost,specialty?memberCost:0,discount/100,effective,
    expectedIngredient,expectedRebate,+r[f.net]-expectedNet,status];
}

/** @param {boolean|"audit"} [source] */
export function auditedRow(row,source=false) {
  return [...row,...pricingAudit(row,source)].join(",");
}
