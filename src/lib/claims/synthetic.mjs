// Strict contract for the generator's unquoted CSV only. Never accept uploads here.
// Two-year roster. Each exiting family is replaced in the same month.
export const population = Object.freeze({distinct: 25000, monthly: 23000});
export const replacements = population.distinct - population.monthly;
export const header = "id,member,date,status,original,drug,class,group,channel,network,quantity,days,ingredient,fee,memberPaid,plan,earned,received,admin,net,refill,reason,type,pharmacy,rx,tier,awp,ceiling,deductible,pa,rebateBps";
const columns = header.split(",");
export const field = Object.fromEntries(columns.map((name, i) => [name, i]));

export const controlMember = "T00001";
export function bucket(member, control = false) {
  if (control) {
    if (member !== controlMember) throw Error("Invalid test employer member");
    return 0;
  }
  if (!/^M\d{5}$/.test(member) || +member.slice(1) < 1 || +member.slice(1) > population.distinct)
    throw Error("Invalid synthetic member");
  return +member.slice(1) % 256;
}

/** @param {string} text @param {string} [expectedMonth] @param {boolean} [control] @returns {string[]} */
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
