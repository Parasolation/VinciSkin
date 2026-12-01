import { expect, it } from "vitest";

import { popularAugments } from "./aramHex";

it("separates rarity and champion and orders by end-of-game holdings", () => {
  const data = {
    catalog: {
      a: { name: "Armor", rarity: "silver" as const },
      b: { name: "Echo", rarity: "gold" as const },
      c: { name: "Ward", rarity: "silver" as const },
    },
    samples: {
      "54": {
        a: { games: 25, win_rate: 0.51 },
        b: { games: 80, win_rate: 0.51 },
        c: { games: 50, win_rate: 0.51 },
      },
      "17": { a: { games: 500, win_rate: 0.51 } },
    },
  };
  expect(popularAugments(data, 54, "silver").map((s) => s.games)).toEqual([50, 25]);
  expect(popularAugments(data, 54, "gold").map((s) => s.name)).toEqual(["Echo"]);
  expect(popularAugments(data, 54, "prismatic")).toEqual([]);
});
