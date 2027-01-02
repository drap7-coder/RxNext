import { bucket, field, parseFile } from "./synthetic.mjs";

export interface ClaimsReader {
  history(member: string, signal: AbortSignal): Promise<string[]>;
}

// Public demo only. A future private reader must authorize on the server.
export type Source = boolean | "audit";
export function claimsPath(control: Source) {
  return control==="audit" ? "/audit-test/" : control ? "/glp1-test/" : "/experience/";
}

function reader(control: Source): ClaimsReader {
  return {
    async history(member, signal) {
      const key = bucket(member, control);
      const response = await fetch(claimsPath(control) + `history/${key}.csv`, { signal });
      if (!response.ok) throw Error("History unavailable");
      const rows = parseFile(await response.text(), undefined, control);
      const matches = rows.filter(row => row.split(",")[field.member] === member);
      if (!matches.length) throw Error("Missing synthetic history");
      return matches;
    },
  };
}
export const demoReader = reader(false);
export const auditReader = reader("audit");
export const controlReader = reader(true);
