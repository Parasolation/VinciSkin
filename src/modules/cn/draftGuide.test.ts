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
  return `<div><div><img alt="${first}" src="${cdn}/${type}/1.png" class="opacity-100"></div>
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
      `<button><img src="${cdn}/perkStyle/1.png" alt="Precision"><img src="${cdn}/perk/1.png" alt="Conqueror"></button>
      <div><div>${optionRow("perk", "Conqueror", "Other")}</div><div></div>
      <div>${optionRow("perk", "Resolve rune", "Other")}</div><div>
      ${optionRow("perkShard", "Force", "Speed")}${optionRow("perkShard", "Force", "Health")}</div></div>`;
    const g = parseDraftGuide(page, "aatrox", "top");
    expect(g.primary[0].map((x) => [x.name, x.selected])).toEqual([
      ["Conqueror", true],
      ["Other", false],
    ]);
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

  it("rejects empty pages and redirects to another lane", () => {
    expect(() => parseDraftGuide(canonical, "aatrox", "top")).toThrow();
    expect(() =>
      parseDraftGuide(canonical + matchup("优势对抗", "A", "55%"), "aatrox", "mid"),
    ).toThrow();
  });
});
