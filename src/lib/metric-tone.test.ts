import { describe, expect, it } from "vitest";
import { changeClass, netResult } from "./metric-tone";

describe("numeric direction", () => {
  it("always uses positive for increases and negative for decreases", () => {
    expect(changeClass(25)).toBe("delta--positive");
    expect(changeClass(-25)).toBe("delta--negative");
    expect(changeClass(-0.005, 2)).toBe("delta--negative");
    expect(changeClass(0.005, 2)).toBe("delta--positive");
  });

  it("keeps zero and amounts rounding to zero neutral", () => {
    expect(changeClass(0)).toBe("delta--neutral");
    expect(changeClass(-0)).toBe("delta--neutral");
    expect(changeClass(0.04, 1)).toBe("delta--neutral");
    expect(changeClass(-0.04, 1)).toBe("delta--neutral");
    expect(changeClass(-0.49, 0)).toBe("delta--neutral");
  });

  it.each([NaN, Infinity, -Infinity])("marks %s unavailable", value => {
    expect(changeClass(value)).toBe("delta--neutral");
    expect(netResult(value)).toMatchObject({ label:"Unavailable", amount:"—", summary:"Unavailable" });
  });

  it("shows accounting amounts on loss cards and a positive magnitude after the word loss", () => {
    expect(netResult(-19527)).toEqual({
      label:"Net loss", amount:"($19,527)", summary:"Net loss of $19,527", className:"delta--negative",
    });
    expect(netResult(8533)).toMatchObject({ label:"Net savings", amount:"$8,533", className:"delta--positive" });
  });

  it("does not present rounded zero as a gain or loss", () => {
    expect(netResult(-0.49)).toMatchObject({ label:"Break-even", amount:"$0", className:"delta--neutral" });
    expect(netResult(0.49).label).toBe("Break-even");
    expect(netResult(-0.5).amount).toBe("($1)");
  });
});
