// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import { parseDraftGuide } from "./draftGuide";

const canonical =
  '<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/aatrox/build/top">';
const cdn = "https://opgg-static.akamaized.net/meta/images/lol/16.23.1";
function matchup(label: string, name: string, rate: string) {
  return `<div><div>${label}</div></div><div><ul><li><a href="?target_champion=enemy">
    <img alt="${name}" src="${cdn}/champion/${name}.png"><strong>${rate}</strong><span><span>1,234</span></span>
    </a></li></ul></div>`;
}

function optionRow(type: string, first: string, second: string) {
  return `<div><div><img alt="${first}" src="${cdn}/${type}/1.png" class="opacity-100"><div><strong>51.7%</strong><strong>70%</strong><span>2,345</span></div></div>
    <div><img alt="${second}" src="${cdn}/${type}/2.png" class="grayscale"></div></div>`;
}

describe("OP.GG draft guide", () => {
  it("keeps opponent portraits and win rates on the subject's side", () => {
    const guide = parseDraftGuide(
      canonical + matchup("优势对抗", "A", "55%") + matchup("劣势对抗", "B", "45%"),
      "aatrox",
      "top",
    );
    expect(guide.weak).toEqual([
      { name: "B", src: cdn + "/champion/B.png", rate: "45%", games: "1,234" },
    ]);
    expect(guide.strong[0]).toMatchObject({ name: "A", rate: "55%" });
    expect(guide.core.icons).toEqual([]);
  });

  it("keeps rune choices in their tree rows, including duplicate selected shards", () => {
    const page =
      canonical +
      `<button><img src="${cdn}/perkStyle/1.png" alt="Precision"><img src="${cdn}/perk/1.png" alt="Conqueror"><strong>61%</strong><span>1,900 场比赛</span><strong>53%</strong></button>
      <div><div>${optionRow("perk", "Conqueror", "Other")}</div><div></div>
      <div>${optionRow("perk", "Resolve rune", "Other")}</div><div>
      ${optionRow("perkShard", "Force", "Speed")}${optionRow("perkShard", "Force", "Health")}</div></div>`;
    const [g] = parseDraftGuide(page, "aatrox", "top").runePages;
    expect(g.primary[0].map((x) => [x.name, x.selected])).toEqual([
      ["Conqueror", true],
      ["Other", false],
    ]);
    expect(g.runeGames).toBe("1,900");
    expect(g.primary[0][0]).toMatchObject({ winRate: "51.7%", pickRate: "70%", games: "2,345" });
    expect(g.primary[0][1].winRate).toBeUndefined();
    expect(g.shards[1][0].games).toBe("2,345");
    expect(g.secondary[0][0].name).toBe("Resolve rune");
    expect(g.shards.map((row) => row[0].name)).toEqual(["Force", "Force"]);
    expect(g.keystone?.src).toBe(cdn + "/perk/1.png");
  });

  it("reads the first item combo and its rates, retaining names if artwork is untrusted", () => {
    const html =
      canonical +
      `<table><caption>Builds Table</caption><tbody><tr><td>
      <img alt="First" src="${cdn}/item/1.png"><img alt="Second" src="https://other.example/item/2.png">
      </td><td><strong>10%</strong></td><td><strong>53%</strong></td></tr>
      <tr><td><img src="${cdn}/item/3.png" alt="Rare"></td></tr></tbody></table>`;
    expect(parseDraftGuide(html, "aatrox", "top").core).toEqual({
      icons: [
        { name: "First", src: cdn + "/item/1.png", count: 1 },
        { name: "Second", src: null, count: 1 },
      ],
      pickRate: "10%",
      winRate: "53%",
    });
  });

  it("requires the selected opponent and reads level order independently of skill priority", () => {
    const base = canonical + matchup("劣势对抗", "B", "45%");
    const html =
      base +
      '<a href="/zh-cn/lol/champions/aatrox/build/top?target_champion=teemo"></a>' +
      '<table><caption>SkillOrder Table</caption><tbody><tr><td><div><img alt="Strike" src="' +
      cdn +
      '/spell/Q.png"><strong translate="no">Q</strong></div><span><strong translate="no">E</strong></span><span><strong translate="no">Q</strong></span><span><strong translate="no">E</strong></span></td></tr></tbody></table>';
    expect(parseDraftGuide(html, "aatrox", "top", "teemo").opening.map((s) => s.key)).toEqual([
      "E",
      "Q",
      "E",
    ]);
    expect(() => parseDraftGuide(html, "aatrox", "top", "malphite")).toThrow();
  });

  it("rejects empty pages and redirects to another lane", () => {
    expect(() => parseDraftGuide(canonical, "aatrox", "top")).toThrow();
    expect(() =>
      parseDraftGuide(canonical + matchup("优势对抗", "A", "55%"), "aatrox", "mid"),
    ).toThrow();
  });
});

it("reads two distinct summoner spell pairs from all tables with their own pick rates", () => {
  const row = (a: string, b: string, rate: string) =>
    `<tr><td><img alt="${a}" src="${cdn}/spell/${a}.png"><img alt="${b}" src="${cdn}/spell/${b}.png"></td><td><strong>${rate}</strong></td></tr>`;
  const table = (rows: string) =>
    "<table><caption>SummonerSpells Table</caption><tbody>" + rows + "</tbody></table>";
  const base = canonical + matchup("优势对抗", "Enemy", "55%");
  const first = row("Flash", "Teleport", "73.88%");
  const second = row("Flash", "Ignite", "24.21%");
  const result = parseDraftGuide(
    base + table(first) + table(row("Teleport", "Flash", "73.88%") + second),
    "aatrox",
    "top",
  );
  expect(result.spells.map((pair) => [pair.icons.map((i) => i.name), pair.pickRate])).toEqual([
    [["Flash", "Teleport"], "73.88%"],
    [["Flash", "Ignite"], "24.21%"],
  ]);
  expect(parseDraftGuide(base + table(first), "aatrox", "top").spells).toHaveLength(1);
});
