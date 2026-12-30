import { createContext, useContext } from "react";
import { type ReportingHistory } from "@/lib/employer";
import control from "@/lib/control.json";
import pressure from "@/lib/pressure.json";

type Category = { fills: number; days: number; net: number; ingredient: number; awp: number; month: string };
export type Breakdown = {
  [key in keyof typeof pressure[number]["breakdown"]]: Record<string, Category>
};
export type Mix = { breakdown: Breakdown };

export const ReportContext = createContext<ReportingHistory | null>(null);
export function useReport() {
  const history = useContext(ReportContext);
  if (!history) throw Error("Choose an employer with claim history");
  const [oldMix, mix]: Mix[] = history.control ? control.pressure : pressure;
  return { history, oldMix, mix };
}
