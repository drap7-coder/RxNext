import { expect, it } from "vitest";
import { channels, mix, settlement, floors } from "./validation";
import { current } from "./employer";
import reps from "./replicates.json";
it("keeps floor protection separate from unpaid earned credits", () => {
  const example = { fills: 2, earned: 50000, received: 45000 };
  expect(settlement(example, 200).balance).toBe(5000);
  expect(settlement(example, 260)).toEqual({
    minimum: 52000,
    short: 2000,
    balance: 7000,
  });
  expect(settlement({ ...example, received: 60000 }, 260).balance).toBe(0);
  const groups = channels.map((k) => settlement(mix.pools[k], floors[k]));
  expect(groups.reduce((sum, r) => sum + r.balance - r.short, 0)).toBe(
    current.rebate,
  );
});
it("partitions net brand claims, members and gross costs", () => {
  expect(channels.reduce((sum, k) => sum + mix.pools[k].fills, 0)).toBe(
    current.fills - current.generic,
  );
  expect(mix.distribution.reduce((a, b) => a + b)).toBe(current.eligible);
  expect(mix.distribution[0]).toBe(current.eligible - current.users);
  expect(mix.classes.Generic.gross + mix.brandCost).toBe(
    current.ingredient + current.fee,
  );
  expect(mix.top5).toBeGreaterThan(current.top1);
  expect(mix.top10).toBeGreaterThan(mix.top5);
});
it("reproduces Summit as the first of ten populations", () => {
  expect(new Set(reps.map((r) => r.seed)).size).toBe(10);
  expect(reps[0].pmpm).toBe(current.net / current.lives / 100);
  expect(reps[0].top1).toBe(current.top1 / current.net);
});
