import type screens from "./screens.json";
export type Screen = typeof screens.summit.items[number];

export type Opportunity = {
  screen?: Screen;
  id: string;
  code: string;
  name: string;
  driver: string;
  value: number;
  annual: number;
  owner: string;
  stage: string;
};

export const opportunities: Opportunity[] = [
  {
    id: "glp1",
    code: "OPP-2094",
    name: "GLP-1 cost and access strategy",
    driver: "GLP-1 utilization",
    value: 286412,
    annual: 3440000,
    owner: "Clinical strategy",
    stage: "Evidence review",
  },
  {
    id: "specialty",
    code: "OPP-2088",
    name: "Specialty site-of-care optimization",
    driver: "Hospital outpatient migration",
    value: 184930,
    annual: 2219000,
    owner: "Network strategy",
    stage: "Requirements set",
  },
  {
    id: "network",
    code: "OPP-2097",
    name: "Preferred pharmacy routing",
    driver: "Retail network pricing",
    value: 121600,
    annual: 486400,
    owner: "Network strategy",
    stage: "Monitoring",
  },
  {
    id: "biosimilar",
    code: "OPP-2071",
    name: "Biosimilar conversion pathway",
    driver: "Reference-product leakage",
    value: 86904,
    annual: 1043000,
    owner: "Formulary",
    stage: "Market screened",
  },
];

export function summarize(opportunities: Opportunity[]) {
  return {
    identifiedValue: opportunities.reduce((sum, item) => sum + item.value, 0),
    annualExposure: opportunities.reduce((sum, item) => sum + item.annual, 0),
  };
}
