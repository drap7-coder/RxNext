import { bucket, field, parseFile } from "./synthetic.mjs";

export interface ClaimsReader {
  history(member: string, signal: AbortSignal): Promise<string[]>;
}

// Public demo only. A future private reader must authorize on the server.
export const demoReader: ClaimsReader = {
  async history(member, signal) {
    const key = bucket(member);
    const response = await fetch(`/experience/history/${key}.csv`, { signal });
    if (!response.ok) throw Error("History unavailable");
    const rows = parseFile(await response.text(), undefined);
    const matches = rows.filter(row => row.split(",")[field.member] === member);
    if (!matches.length) throw Error("Missing synthetic history");
    return matches;
  },
};
