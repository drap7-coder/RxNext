import { describe, expect, it } from "vitest";
import { metricTone, changeClass, netLabel, toneClass } from "@/lib/metric-tone";

describe("metricTone", () => {
  it("treats higher cost as adverse and lower cost as favorable", () => {
    expect(metricTone(100, { higherIsWorse: true })).toBe("adverse");
    expect(metricTone(-50, { higherIsWorse: true })).toBe("favorable");
  });

  it("treats higher savings/ROI as favorable and losses as adverse", () => {
    expect(metricTone(250_000, { higherIsWorse: false })).toBe("favorable");
    expect(metricTone(-10_000, { higherIsWorse: false })).toBe("adverse");
  });

  it("defaults higherIsWorse to false", () => {
    expect(metricTone(1)).toBe("favorable");
    expect(metricTone(-1)).toBe("adverse");
  });

  it("returns neutral for zero and near-zero within epsilon", () => {
    expect(metricTone(0)).toBe("neutral");
    expect(metricTone(1e-12)).toBe("neutral");
    expect(metricTone(-1e-12)).toBe("neutral");
    expect(metricTone(0.05, { epsilon: 0.1 })).toBe("neutral");
    expect(metricTone(0.2, { epsilon: 0.1 })).toBe("favorable");
  });

  it("returns neutral for non-finite values", () => {
    expect(metricTone(Number.NaN)).toBe("neutral");
    expect(metricTone(Number.POSITIVE_INFINITY)).toBe("neutral");
    expect(metricTone(Number.NEGATIVE_INFINITY)).toBe("neutral");
  });
});

describe("tone helpers", () => {
  it("builds tone class names", () => {
    expect(toneClass("adverse")).toBe("delta--adverse");
    expect(toneClass("favorable", "chip")).toBe("chip--favorable");
  });

  it("separates cost, savings and neutral activity even when the signs match", () => {
    expect(changeClass(1, "cost")).toBe("delta--adverse");
    expect(changeClass(-1, "cost")).toBe("delta--favorable");
    expect(changeClass(1, "savings")).toBe("delta--favorable");
    expect(changeClass(-1, "savings")).toBe("delta--adverse");
    expect(changeClass(1, "neutral")).toBe("delta--neutral");
    expect(changeClass(-1, "neutral")).toBe("delta--neutral");
    expect(changeClass(-0.04, "cost", 1)).toBe("delta--neutral");
    expect(changeClass(0, "cost")).toBe("delta--neutral");
    expect(changeClass(-0.5, "savings", 0)).toBe("delta--adverse");
    expect(netLabel(0.49)).toBe("Break-even");
    expect(netLabel(-0.5)).toBe("Net loss");
    expect(netLabel(0.5)).toBe("Net savings");
  });
});
