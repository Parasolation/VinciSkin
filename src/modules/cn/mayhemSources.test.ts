// @vitest-environment happy-dom
import { expect, it } from "vitest";

import {
  parseHexdataRanks,
  parseReference,
  referenceUrl,
  parseAugmentAssets,
} from "./mayhemSources";

it("reads only the selected hero's augment rates and keeps the site's sample", () => {
  const url = referenceUrl("hexdata", "malphite", 54);
  const html =
    '<link rel="canonical" href="' +
    url +
    '"><main>数据日期 2026-11-29。<table><tbody><tr><td><a href="/augment/3049-armored-impact">Armor</a></td><td>94.4</td><td>57.8%</td><td>363,415</td></tr><tr><td><a href="/item/2">Shoes</a></td><td>1</td><td>50%</td><td>20</td></tr></tbody></table></main>';
  expect(parseReference(html, "hexdata", "malphite", 54)).toMatchObject({
    date: "2026-11-29",
    rows: [{ id: "3049", hexScore: 94.4, winRate: 57.8, games: 363415 }],
  });
  expect(() => parseReference(html, "hexdata", "teemo", 17)).toThrow();
});
it("maps the original icon and rarity through a numeric augment ID", () => {
  expect(
    parseAugmentAssets(
      JSON.stringify([
        {
          augmentID: 3049,
          name_cn: "Armor",
          large_Icon: "https://game.gtimg.cn/images/lol/act/img/rune/armoredimpact_large.png",
          level: "kGold",
        },
      ]),
    )[0],
  ).toMatchObject({ id: "3049", rarity: "gold", name: "Armor" });
});

it("reads hero win rates, games and snapshot date from Hexdata's public list", () => {
  const html =
    '<link rel="canonical" href="https://hexdata.com.cn/heroes"><main>Patch 16.23 数据日期 2026-11-29<table><tbody><tr><td><a href="/hero/54-malphite">熔岩巨兽（墨菲特）</a></td><td>胜率 47.8% · 样本 4,208,887</td></tr></tbody></table></main>';
  expect(parseHexdataRanks(html)).toMatchObject({
    date: "2026-11-29",
    patch: "16.23",
    entries: [{ id: 54, key: "malphite", name: "熔岩巨兽", win: 47.8, games: 4208887 }],
  });
});
