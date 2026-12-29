import { expect, it } from "vitest";
import { compactMoney, direction, roundedChange, pct } from "./format";

it("shows the direction of spend independently of savings value", () => {
  expect(direction(2)).toBe("rx-up");
  expect(direction(-2)).toBe("rx-down");
  expect(direction(0)).toBe("rx-flat");
});
it("rounds dashboard changes while keeping signs and small amounts", () => {
  expect(roundedChange(3829459.87)).toBe("+$3.83M");
  expect(roundedChange(-43488)).toBe("−$43k");
  expect(roundedChange(-0.28)).toBe("−$0.28");
  expect(compactMoney(-522000)).toBe("−$522k");
  expect(roundedChange(0)).toBe("$0");
  expect(pct(0.05567)).toBe("5.6%");
});
