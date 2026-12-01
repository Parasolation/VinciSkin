// @vitest-environment happy-dom

import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import type { CnHero } from "@/lib/tauri";
import { mockInvoke } from "@/test/mocks/tauri";
import { createTestQueryClient } from "@/test/utils";

import { parseDraftGuide } from "../draftGuide";
import { CnDraftGuide } from "./CnDraftGuide";
import { RuneCard, ItemCard } from "./CnGuideCards";
import { CnMayhemScoreButton } from "./CnMayhemScoreButton";

const heroes: CnHero[] = [
  { id: 54, alias: "Malphite", name: "Malphite", portraitUrl: null, keywords: ["石头人"] },
  { id: 266, alias: "Aatrox", name: "Aatrox", portraitUrl: null, keywords: [] },
  { id: 17, alias: "Teemo", name: "Teemo", portraitUrl: null, keywords: [] },
];
const cdn = "https://opgg-static.akamaized.net/meta/images/lol/16.23.1";
beforeEach(() => {
  localStorage.clear();
  mockInvoke.mockReset();
  mockInvoke.mockImplementation(async (_cmd, { slug, lane, counters, opponent }) => {
    const path = `/zh-cn/lol/champions/${slug}/${counters ? "counters" : "build"}/${lane}`;
    const canonical = `<link rel="canonical" href="https://op.gg${path}">`;
    const value = counters
      ? '<main><ul><li><img src="' +
        cdn +
        '/champion/Malphite.png" alt="Malphite"><strong>45.12%</strong><div>2,345</div></li></ul></main>'
      : `<a href="${path}?target_champion=${opponent}"></a><table><caption>Builds Table</caption><tbody><tr><td><img src="${cdn}/item/1.png" alt="${slug}-${opponent ?? lane}"></td></tr></tbody></table><table><caption>Boots Table</caption><tbody><tr><td><img src="${cdn}/item/2.png" alt="boots-${slug}-${opponent ?? lane}"></td></tr></tbody></table>`;
    return { ok: true, value: canonical + value };
  });
});
function setup(own: CnHero | null, enemies: number[], hasSkinColumn = false) {
  const client = createTestQueryClient();
  const view = (self: CnHero | null, ids: number[]) => (
    <QueryClientProvider client={client}>
      <CnDraftGuide
        hasSkinColumn={hasSkinColumn}
        own={self}
        heroes={heroes}
        enemies={ids}
        rosterFailed={false}
        retryRoster={() => {}}
      />
    </QueryClientProvider>
  );
  const result = render(view(own, enemies));
  return (self: CnHero | null, ids: number[]) => result.rerender(view(self, ids));
}
it("switches from scouting to a filtered matchup on pick, and can return to the general guide", async () => {
  const update = setup(null, [266, 0, 0, 0, 0]);
  await screen.findByAltText("aatrox-top");
  update(heroes[0], [266, 0, 0, 0, 0]);
  expect((await screen.findAllByAltText("malphite-aatrox")).length).toBeGreaterThan(0);
  expect(await screen.findByText("54.88%")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "My champion" }));
  await screen.findByAltText("malphite-top");
  fireEvent.click(screen.getByRole("button", { name: "Aatrox" }));
  await screen.findByAltText("aatrox-top");
  fireEvent.click(screen.getByRole("button", { name: "Mid" }));
  await screen.findByAltText("aatrox-mid");
  expect(mockInvoke.mock.calls.every((call) => call[0] === "get_opgg_draft_page")).toBe(true);
});
it("saves a searched champion and compares the pool using one enemy table, including after reopening", async () => {
  setup(null, [266, 0, 0, 0, 0]);
  fireEvent.click(screen.getByRole("button", { name: "Champion pool" }));
  fireEvent.change(screen.getByPlaceholderText("Search champions"), {
    target: { value: "石头人" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Malphite" }));
  expect(await screen.findByText("54.88%")).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("vinciskin-draft-pool-v1")!)).toEqual([54]);
  fireEvent.click(screen.getByRole("button", { name: "Guide" }));
  fireEvent.click(screen.getByRole("button", { name: "Champion pool" }));
  expect(await screen.findByText("54.88%")).toBeInTheDocument();
  expect(mockInvoke.mock.calls.filter((call) => call[1].counters)).toHaveLength(1);
});
it("waits for an explicit opponent when several picks are revealed, and clears a removed opponent", async () => {
  const update = setup(heroes[0], [266, 17, 0, 0, 0]);
  expect(await screen.findByText("Select the opposing laner above.")).toBeInTheDocument();
  const build = await screen.findByRole("region", { name: "General champion build" });
  expect(within(build).getByAltText("malphite-top")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Teemo" }));
  expect((await screen.findAllByAltText("malphite-teemo")).length).toBeGreaterThan(0);
  update(heroes[0], [0, 0, 0, 0, 0]);
  expect(
    within(screen.getByRole("navigation")).getByRole("button", { name: "Guide" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByAltText("malphite-teemo")).toBeNull();
});

it("inspects individual runes and clears the detail when the guide changes", async () => {
  const page = (name: string) =>
    parseDraftGuide(
      `<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/aatrox/build/top">
    <button><img src="${cdn}/perkStyle/1.png"></button><div><div><div>
    <div><img src="${cdn}/perk/1.png" alt="${name}" class="opacity-100"></div>
    <div><img src="${cdn}/perk/2.png" alt="Other"><strong>54%</strong><strong>8%</strong><span>25</span></div>
    </div></div></div>`,
      "aatrox",
      "top",
    );

  const view = render(<RuneCard guide={page("Comet")} />);
  expect(screen.queryByRole("tooltip")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Other" }));
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Other");
  expect(screen.getByText("54%")).toBeInTheDocument();
  expect(screen.getByText("8%")).toBeInTheDocument();
  expect(screen.getByText(/25 games/)).toBeInTheDocument();
  view.rerender(<RuneCard guide={page("Grasp")} />);
  expect(screen.queryByText("54%")).toBeNull();
  expect(screen.getByText("Grasp")).toBeInTheDocument();
});

it("keeps a single local opening setup below the skin picker while the target changes", async () => {
  setup(heroes[0], [266, 17, 0, 0, 0], true);
  const footer = screen.getByRole("region", { name: "Opening setup" });
  await within(footer).findByText("boots-malphite-top");
  fireEvent.click(screen.getByRole("button", { name: "Teemo" }));
  await within(footer).findByText("boots-malphite-teemo");
  expect(screen.getAllByRole("heading", { name: "Levels 1–3" })).toHaveLength(1);
  expect(screen.getAllByRole("heading", { name: "Boots" })).toHaveLength(1);
  expect(document.querySelector("aside details")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Champion pool" }));
  expect(within(footer).getByText("boots-malphite-teemo")).toBeInTheDocument();
});

it("shows only the recommended shard from each slot, including repeated choices", async () => {
  const rows = ["Speed", "Health", "Health"]
    .map(
      (name) =>
        `<div><div><img src="${cdn}/perkShard/1.png" alt="${name}" class="opacity-100"></div><div><img src="${cdn}/perkShard/2.png" alt="Unused"></div></div>`,
    )
    .join("");
  const tree = `<div><div><div><img src="${cdn}/perk/1.png" alt="Main" class="opacity-100"></div><div><img src="${cdn}/perk/2.png" alt="Other"></div></div></div>`;
  const page = parseDraftGuide(
    `<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/aatrox/build/top"><button><img src="${cdn}/perkStyle/1.png"></button><div>${tree}${tree}<div>${rows}</div></div>`,
    "aatrox",
    "top",
  );
  render(<RuneCard guide={page} />);
  const shards = within(screen.getByRole("group", { name: /shards/i }));
  expect(
    shards
      .getAllByRole("button")
      .map((button) => within(button).getByRole("img").getAttribute("alt")),
  ).toEqual(["Speed", "Health", "Health"]);
  fireEvent.click(shards.getAllByRole("button")[2]);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Health");
});

it("labels a general build when the opponent page has runes but no core items", async () => {
  const loader = mockInvoke.getMockImplementation()!;
  mockInvoke.mockImplementation(async (cmd, args) => {
    if (args.opponent && !args.counters) {
      return {
        ok: true,
        value: `<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/malphite/build/top"><a href="/zh-cn/lol/champions/malphite/build/top?target_champion=aatrox"></a><button><img src="${cdn}/perkStyle/1.png"></button><div><div><div><div><img src="${cdn}/perk/1.png" alt="Comet"></div><div><img src="${cdn}/perk/2.png" alt="Other"></div></div></div></div>`,
      };
    }
    return loader(cmd, args);
  });
  setup(heroes[0], [266]);
  const build = await screen.findByRole("region", { name: "General champion build" });
  expect(within(build).getByAltText("malphite-top")).toBeVisible();
  expect(screen.getByRole("button", { name: "Comet" })).toBeInTheDocument();
});

it("lists the first three builds and keeps them visible when the rune page changes", () => {
  const asset = (name: string, id: number) => ({
    id,
    name,
    image_url: cdn + "/perk/" + id + ".png",
  });
  const style = asset("Style", 8000);
  const recommendations = ["Comet", "Grasp"].map((name, i) => {
    const rune = asset(name, 8200 + i);
    const shard = asset("Shard" + i, 5000 + i);
    return {
      primary_rune: rune,
      play: 80 - i * 40,
      pick_rate: 0.8 - i * 0.4,
      win_rate: 0.5 + i * 0.1,
      importClientData: { championKey: "aatrox" },
      builds: [
        {
          primary_perk_style: style,
          perk_sub_style: style,
          main_runes: [[{ ...rune, isActive: true }]],
          sub_runes: [[{ ...rune, isActive: true }]],
          shards: [[{ ...shard, isActive: true }]],
        },
      ],
    };
  });
  const record = "8:" + JSON.stringify(["$", { data: { rune_pages: recommendations } }]) + "\n";
  const flight = [record.slice(0, 55), record.slice(55)]
    .map((part) => `<script>self.__next_f.push(${JSON.stringify([1, part])})</script>`)
    .join("");
  const row = (name: string, rate: string, win: string) =>
    `<tr><td><img src="${cdn}/item/1.png" alt="${name}"></td><td><strong>${rate}</strong><span>123 场比赛</span></td><td><strong>${win}</strong></td></tr>`;
  const guide = parseDraftGuide(
    '<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/aatrox/build/top">' +
      flight +
      "<table><caption>Builds Table</caption><tbody>" +
      row("Armor", "40%", "52%") +
      row("Shield", "12%", "48%") +
      row("Helm", "10%", "55%") +
      row("Cloak", "5%", "51%") +
      "</tbody></table>",
    "aatrox",
    "top",
  );
  render(
    <>
      <ItemCard guide={guide} />
      <RuneCard guide={guide} />
    </>,
  );
  const table = within(screen.getByRole("table"));
  expect(table.getAllByRole("row")).toHaveLength(4);
  expect(table.getByAltText("Armor")).toBeVisible();
  expect(table.getByAltText("Shield")).toBeVisible();
  expect(table.getByAltText("Helm")).toBeVisible();
  expect(table.queryByAltText("Cloak")).toBeNull();
  expect(within(table.getAllByRole("row")[2]).getByText("48%")).toBeVisible();
  expect(screen.getByRole("button", { name: /Comet.*80.00%/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: /Grasp.*40.00%/ }));
  expect(screen.getByRole("button", { name: /Grasp.*40.00%/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByText("60.00%")).toBeVisible();
  expect(screen.getByAltText("Shard1")).toBeVisible();
  expect(screen.queryByAltText("Shard0")).toBeNull();
  expect(table.getByAltText("Shield")).toBeVisible();
});

it("opens Hexdata only on demand and offers the official page if the window fails", async () => {
  mockInvoke.mockRejectedValueOnce(new Error("window unavailable"));
  render(
    <QueryClientProvider client={createTestQueryClient()}>
      <CnMayhemScoreButton />
    </QueryClientProvider>,
  );
  expect(mockInvoke).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Mayhem score" }));
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Open Hexdata in browser" })).toHaveAttribute(
      "href",
      "https://hexdata.com.cn/matchmaking-position",
    ),
  );
  expect(mockInvoke.mock.calls.map((call) => call[0])).toEqual(["open_cn_mayhem_score"]);
});
