import { z } from "zod";

import { opggRecords } from "./opggRecords";

const asset = z.object({ id: z.number(), name: z.string(), image_url: z.string() });
const option = asset.extend({
  isActive: z.boolean(),
  play: z.number().optional(),
  pick_rate: z.number().optional(),
  win_rate: z.number().optional(),
});
const rows = option.array().array();
const tree = z.object({
  primary_perk_style: asset,
  perk_sub_style: asset,
  main_runes: rows,
  sub_runes: rows,
  shards: rows,
});
const recommendation = z.object({
  play: z.number().int().nonnegative(),
  pick_rate: z.number().min(0).max(1),
  win_rate: z.number().min(0).max(1),
  primary_rune: asset,
  builds: tree.array().nonempty(),
  importClientData: z.object({ championKey: z.string() }),
});

function artwork(value: z.infer<typeof asset>) {
  return {
    name: value.name,
    src: value.image_url.startsWith("https://opgg-static.akamaized.net/meta/images/lol/")
      ? value.image_url
      : null,
  };
}

function choices(
  set: z.infer<typeof rows>,
  stats: z.infer<typeof rows> | undefined,
  shards = false,
) {
  return set.map((row, slot) =>
    row.map((rune) => {
      const stat = stats?.[slot]?.find((entry) => entry.id === rune.id);
      const pick = stat?.pick_rate;
      return {
        ...artwork(rune),
        selected: rune.isActive,
        games: stat?.play?.toLocaleString("en-US"),
        pickRate: pick === undefined ? undefined : (pick * (shards ? 100 : 1)).toFixed(1) + "%",
        winRate: stat?.win_rate === undefined ? undefined : stat.win_rate.toFixed(1) + "%",
      };
    }),
  );
}

function fromRecord(record: unknown, slug: string) {
  const pending: unknown[] = [record];
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== "object") continue;
    if (!("rune_pages" in node) || !Array.isArray(node.rune_pages)) {
      pending.push(...Object.values(node));
      continue;
    }

    const stats =
      "single_rune_builds" in node ? tree.array().safeParse(node.single_rune_builds) : undefined;
    return node.rune_pages.slice(0, 2).flatMap((raw) => {
      const parsed = recommendation.safeParse(raw);
      if (
        !parsed.success ||
        parsed.data.importClientData.championKey.toLowerCase() !== slug.toLowerCase()
      )
        return [];
      const page = parsed.data;
      const build = page.builds[0];
      const primary = stats?.data?.find(
        (r) => r.primary_perk_style.id === build.primary_perk_style.id,
      );
      const secondary = stats?.data?.find((r) => r.perk_sub_style.id === build.perk_sub_style.id);

      return [
        {
          paths: [artwork(build.primary_perk_style), artwork(build.perk_sub_style)],
          keystone: artwork(page.primary_rune),
          primary: choices(build.main_runes, primary?.main_runes),
          secondary: choices(build.sub_runes, secondary?.sub_runes),
          shards: choices(build.shards, primary?.shards, true),
          runeGames: page.play.toLocaleString("en-US"),
          runePickRate: (page.pick_rate * 100).toFixed(2) + "%",
          runeWinRate: (page.win_rate * 100).toFixed(2) + "%",
        },
      ];
    });
  }
  return [];
}

/** OP.GG embeds both rune pages in React flight data and renders only the expanded one in HTML. */
export function readRunePages(page: DocumentFragment, slug: string) {
  for (const record of opggRecords(page, '"rune_pages":[')) {
    const pages = fromRecord(record, slug);
    if (pages.length) return pages;
  }
  return [];
}
