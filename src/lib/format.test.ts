import { expect, it } from "vitest";
import { summaryMoney, compactMoney, money, changeDisplay, pct, percentLabel } from "./format";

it("shows direction once while keeping compact units and small values", () => {
  expect(changeDisplay(3829459.87).text).toBe("↑ $3.83M");
  expect(changeDisplay(-43488).text).toBe("↓ ($43k)");
  expect(changeDisplay(-0.28).text).toBe("↓ ($0.28)");
  expect(changeDisplay(-1250, "count").text).toBe("↓ (1,250)");
  expect(changeDisplay(18.4, "percent").label).toBe("Increase of 18.4%");
  expect(changeDisplay(-4, "points").label).toBe("Decrease of 4.0 percentage points");
  expect(compactMoney(-522000)).toBe("($522k)");
  expect(pct(0.05567)).toBe("5.6%");
});

it("does not show arrows for missing data or numbers rounded to zero", () => {
  expect(changeDisplay(0).label).toBe("No change");
  expect(changeDisplay(-0.04, "percent").text).toBe("0.0%");
  expect(changeDisplay(0.49, "money").text).toBe("$0");
  expect(changeDisplay(-0.005, "money", 2).text).toBe("↓ ($0.01)");
  expect(changeDisplay(-0.001).text).toBe("$0");
  expect(money(-0, 2)).toBe("$0.00");
  expect(compactMoney(-0.49)).toBe("$0");
  expect(changeDisplay(NaN).text).toBe("—");
  expect(changeDisplay(Infinity).label).toBe("Unavailable");
});

it("uses parentheses for negative changes without doubling the sign", () => {
  expect(money(-258556.66, 2)).toBe("($258,556.66)");
  expect(percentLabel(-10.6)).toBe("(10.6%)");
  expect(percentLabel(-0.01)).toBe("0.0%");
  expect(changeDisplay(-10.6, "percent").text).toBe("↓ (10.6%)");
  expect(changeDisplay(-3.6, "points").text).toBe("↓ (3.6 pts)");
  expect(changeDisplay(11.1, "percent").text).toBe("↑ 11.1%");
  expect(changeDisplay(-0.01, "percent").text).toBe("0.0%");
});

it("rounds decision summaries without altering claim prices or accounting signs",()=>{
  expect(changeDisplay(-100000.54,"summary").text).toBe("↓ ($100K)");
  expect(summaryMoney(100000.54)).toBe("$100K");
  expect(summaryMoney(590147.89)).toBe("$590K");
  expect(summaryMoney(1447900.75)).toBe("$1.45M");
  expect(summaryMoney(-999500)).toBe("($1M)");
  expect(summaryMoney(-8240.38)).toBe("($8,240)");
  expect(summaryMoney(1200)).toBe("$1,200");
  expect(money(100000.54,2)).toBe("$100,000.54");
});
