import { createContext, useContext } from "react";
import type { Comparison } from "@/lib/periods";
export type { Breakdown, Mix } from "@/lib/periods";

export const ReportContext = createContext<Comparison | null>(null);
export function useReport() {
  const comparison = useContext(ReportContext);
  if (!comparison) throw Error("Choose an employer with claim history");
  return comparison;
}
