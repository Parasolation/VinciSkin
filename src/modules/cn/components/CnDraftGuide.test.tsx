// @vitest-environment happy-dom

import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import type { CnHero } from "@/lib/tauri";
import { mockInvoke } from "@/test/mocks/tauri";
import { createTestQueryClient } from "@/test/utils";

import { parseDraftGuide } from "../draftGuide";
import { CnDraftGuide } from "./CnDraftGuide";
import { RuneCard } from "./CnGuideCards";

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
      : `<a href="${path}?target_champion=${opponent}"></a><table><caption>Builds Table</caption><tbody><tr><td><img src="${cdn}/item/1.png" alt="${slug}-${opponent ?? lane}"></td></tr></tbody></table>`;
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

it("inspects individual runes and clears the detail when the guide changes", () => {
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
  fireEvent.focus(screen.getByRole("button", { name: "Other" }));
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
  await within(footer).findByText("malphite-top");
  fireEvent.click(screen.getByRole("button", { name: "Teemo" }));
  await within(footer).findByText("malphite-teemo");
  expect(screen.getAllByRole("heading", { name: "Levels 1–3" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Champion pool" }));
  expect(within(footer).getByText("malphite-teemo")).toBeInTheDocument();
});

it("shows only the recommended shard from each slot, including repeated choices", () => {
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
  expect(screen.getByText("Health")).toBeVisible();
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
