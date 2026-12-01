// @vitest-environment happy-dom

import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import type { CnHero } from "@/lib/tauri";
import { mockInvoke } from "@/test/mocks/tauri";
import { createTestQueryClient } from "@/test/utils";

import { CnDraftGuide } from "./CnDraftGuide";

const heroes: CnHero[] = [
  { id: 54, alias: "Malphite", name: "Malphite", portraitUrl: null, keywords: [] },
  { id: 266, alias: "Aatrox", name: "Aatrox", portraitUrl: null, keywords: [] },
];

it("reads an enemy before the local pick, switches guides without skin commands and reuses cached data", async () => {
  mockInvoke.mockReset();
  mockInvoke.mockImplementation(async (_command, { slug, lane }) => ({
    ok: true,
    value: `<link rel="canonical" href="https://op.gg/zh-cn/lol/champions/${slug}/build/${lane}">
      <table><caption>Builds Table</caption><tbody><tr><td><img src="https://opgg-static.akamaized.net/meta/images/lol/16.23.1/item/1.png" alt="${slug}-${lane}"></td></tr></tbody></table>`,
  }));
  const client = createTestQueryClient();
  const view = (own: CnHero | null, enemy: number) => (
    <QueryClientProvider client={client}>
      <CnDraftGuide
        own={own}
        heroes={heroes}
        enemies={[enemy, 0, 0, 0, 0]}
        rosterFailed={false}
        retryRoster={() => {}}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(view(null, 266));
  await screen.findByAltText("aatrox-top");

  rerender(view(heroes[0], 266));
  await screen.findByAltText("malphite-top");
  fireEvent.click(screen.getByRole("button", { name: "Aatrox" }));
  await screen.findByAltText("aatrox-top");
  fireEvent.click(screen.getByRole("button", { name: "Mid" }));
  await screen.findByAltText("aatrox-mid");
  fireEvent.click(screen.getByRole("button", { name: "My champion" }));
  await screen.findByAltText("malphite-top");
  expect(mockInvoke.mock.calls.map((call) => call[0])).toEqual(
    Array(3).fill("get_opgg_draft_page"),
  );

  rerender(view(null, 0));
  await waitFor(() => expect(screen.queryByAltText("malphite-top")).toBeNull());
  expect(screen.getByRole("button", { name: "My champion" })).toBeDisabled();
});
