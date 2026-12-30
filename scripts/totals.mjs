// Shared by both synthetic employers. Prices are unsigned cents here.
// Only the status determines the direction of a payment or reversal.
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

export function reportingPeriods() {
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
  return { months, years };
}

export function recordEvent(month, year, {
  sign, supply, type, name, group, channel, network, ingredient, fee, memberPaid, plan,
  earned, received, admin, net,
}) {
  for (const t of [month, year]) {
    t.events++;
    t.rejects += +(sign === 0);
    t.reversals += +(sign < 0);
    t.fills += sign;
    t.days += sign * supply;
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
  const groupTotal = (year.groups[group] ??= {
    events: 0,
    fills: 0,
    net: 0,
  });
  groupTotal.events++;
  groupTotal.fills += sign;
  groupTotal.net += sign * (plan - earned + admin);
  const channelTotal = (year.channels[channel] ??= {
    fills: 0,
    net: 0,
  });
  channelTotal.fills += sign;
  channelTotal.net += sign * net;
  const drugTotal = (year.drugs[name] ??= { fills: 0, net: 0 });
  drugTotal.fills += sign;
  drugTotal.net += sign * net;
}

export function summarizeRoster(y, costs) {
  y.top1 = costs
    .sort((a, b) => b - a)
    .slice(0, Math.ceil(costs.length / 100))
    .reduce((a, b) => a + b, 0);
  y.eligible = costs.length;
}
