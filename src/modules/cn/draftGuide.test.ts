// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import { parseDraftGuide } from "./draftGuide";

const canonical =
  '<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/aatrox/build/top">';
function matchup(label: string, name: string, rate: string) {
  return `<div><div>${label}</div></div><div><ul><li><a href="?target_champion=enemy">
    <img alt="${name}"><strong>${rate}</strong><span><span>1,234</span></span>
    </a></li></ul></div>`;
}

describe("OP.GG draft guide", () => {
  it("keeps matchup rates on the subject's side and tolerates missing items", () => {
    const page = canonical + matchup("优势对抗", "A", "55%") + matchup("劣势对抗", "B", "45%");
    const guide = parseDraftGuide(page, "aatrox", "top");
    expect(guide.weak).toEqual([{ name: "B", rate: "45%", games: "1,234" }]);
    expect(guide.strong).toEqual([{ name: "A", rate: "55%", games: "1,234" }]);
    expect(guide.core.names).toEqual([]);
  });

  it("reads the recommended rune page, preserves repeated shards and takes the first core build", () => {
    const page =
      canonical +
      `<div><button><img src="/perkStyle/1" alt="Precision"></button>
      <img class="opacity-100" src="/perk/1" alt="Conqueror"><img class="grayscale" src="/perk/2" alt="Other">
      <img class="opacity-100" src="/perkShard/1" alt="Force"><img class="opacity-100" src="/perkShard/1" alt="Force">
      </div><table><caption>Builds Table</caption><tbody><tr><td><img src="/item/1" alt="First">
      <img src="/item/2" alt="Second"></td><td><strong>10%</strong></td></tr>
      <tr><td><img src="/item/3" alt="Rare"></td></tr></tbody></table>`;
    const guide = parseDraftGuide(page, "aatrox", "top");
    expect(guide.runes).toEqual(["Conqueror"]);
    expect(guide.shards).toEqual(["Force", "Force"]);
    expect(guide.core).toEqual({ names: ["First", "Second"], pickRate: "10%" });
  });

  it("rejects empty pages and redirects to another lane", () => {
    expect(() => parseDraftGuide(canonical, "aatrox", "top")).toThrow();
    expect(() =>
      parseDraftGuide(canonical + matchup("优势对抗", "A", "55%"), "aatrox", "mid"),
    ).toThrow();
  });
});
