import { describe, expect, it } from "vitest";
import { defaultProjectionInputs } from "@/lib/claims";
import { opportunities } from "@/lib/opportunities";
import {
  detectOpportunityGaps,
  rankSolutionsForGaps,
} from "@/lib/solution-matching";
import { solutions } from "@/lib/solutions";

describe("gap-to-solution matching", () => {
  it("detects specialty gaps from the site-of-care opportunity", () => {
    const opportunity = opportunities.find((item) => item.id === "specialty")!;
    const gaps = detectOpportunityGaps(opportunity, defaultProjectionInputs);
    expect(gaps.map((gap) => gap.id)).toContain("specialty-share");
    expect(gaps.map((gap) => gap.id)).toContain("site-routing");
  });

  it("ranks GLP-1-specific solutions from the detected objectives", () => {
    const opportunity = opportunities.find((item) => item.id === "glp1")!;
    const gaps = detectOpportunityGaps(opportunity, defaultProjectionInputs);
    const ranked = rankSolutionsForGaps(solutions, gaps);
    expect(ranked[0].fit).toBeGreaterThanOrEqual(ranked.at(-1)!.fit);
    expect(
      ranked.slice(0, 3).some((item) => item.solution.id === "glp1-direct"),
    ).toBe(true);
  });

  it("does not recommend a retail cost-plus pharmacy for a PBM administration fee review", () => {
    const opportunity = {...opportunities[0], id:"contract", name:"PBM administration fee"};
    const gaps = detectOpportunityGaps(opportunity, defaultProjectionInputs);
    const ranked = rankSolutionsForGaps(solutions, gaps);
    expect(ranked[0].solution.category.toLowerCase()).toContain("pbm");
    expect(
      ranked.findIndex((item) => item.solution.id === "cost-plus"),
    ).toBeGreaterThan(2);
  });

  it("prioritizes formulary capability for a biosimilar conversion gap", () => {
    const opportunity = opportunities.find((item) => item.id === "biosimilar")!;
    const gaps = detectOpportunityGaps(opportunity, defaultProjectionInputs);
    const ranked = rankSolutionsForGaps(solutions, gaps);
    expect(ranked[0].solution.id).toBe("navitus");
  });
});

it("traces all displayed scores to objective ratings and capability keywords", () => {
  expect(rankSolutionsForGaps(solutions, [])).toEqual([]);
  for (const opportunity of opportunities) {
    const gaps = detectOpportunityGaps(opportunity, defaultProjectionInputs);
    for (const item of rankSolutionsForGaps(solutions,gaps)) {
      expect(item.fit).toBe(Math.round(item.objectiveScore*.6+item.capabilityScore*.4));
      expect(item.fit).toBeLessThanOrEqual(100);
      expect(item.fit).toBeGreaterThanOrEqual(0);
    }
  }
});
