// @vitest-environment happy-dom

import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { createTestQueryClient } from "@/test/utils";

import { cnQueries } from "../api/queries";
import { CnClientGuide } from "./CnClientGuide";

it("keeps the ranked matchup when champ select closes and follows the next Mayhem queue", async () => {
  const client = createTestQueryClient();
  const statusKey = cnQueries.overlayStatus().queryKey;
  const draft = { championId: 54, queueId: 420, enemies: [266, 0, 0, 0, 0] };
  const closed = {
    running: true,
    applied: null,
    error: null,
    guideDraft: draft,
    currentChampion: null,
    queueId: null,
    enemies: [0, 0, 0, 0, 0],
  };
  client.setQueryData(statusKey, { ...closed, currentChampion: 54, queueId: 420 });
  client.setQueryData(cnQueries.heroes().queryKey, {
    version: "test",
    heroes: [
      { id: 54, name: "Malphite", alias: "Malphite", keywords: [], portraitUrl: null },
      { id: 266, name: "Aatrox", alias: "Aatrox", keywords: [], portraitUrl: null },
    ],
  });

  render(
    <QueryClientProvider client={client}>
      <CnClientGuide />
    </QueryClientProvider>,
  );
  const enemySlot = await screen.findByRole("button", { name: "Aatrox" });
  fireEvent.click(screen.getByRole("button", { name: "Champion pool" }));
  await act(() => {
    client.setQueryData(statusKey, closed);
  });
  expect(screen.getByRole("button", { name: "Champion pool" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(enemySlot).toBeInTheDocument();
  expect(enemySlot).toBeEnabled();

  await act(() => {
    client.setQueryData(statusKey, { ...closed, guideDraft: { ...draft, queueId: 2400 } });
  });
  expect(await screen.findByRole("button", { name: "ARAM Mayhem" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
