import { z } from "zod";

import { guideIcon, readPage } from "./draftGuide";
import { opggRecords } from "./opggRecords";

const queues = new Set([2400, 2401, 2403, 2405, 2410, 3240, 3270]);

export function isMayhemQueue(id?: number | null) {
  return id != null && queues.has(id);
}

export function mayhemUrl(slug?: string, section: "build" | "augments" = "build") {
  return (
    "https://op.gg/zh-cn/lol/modes/aram-mayhem" +
    (slug ? "/" + encodeURIComponent(slug) + "/" + section : "")
  );
}

const champion = z.object({
  champion_id: z.number().int().positive().optional(),
  key: z.string().regex(/^[a-z0-9]+$/),
  name: z.string(),
  image_url: z.string(),
  rank: z.number().int().positive(),
  tier: z.number().int().nonnegative(),
});

export function parseMayhemRanks(html: string) {
  const page = readPage(html, mayhemUrl());
  for (const record of opggRecords(page, '"champions":[')) {
    const pending: unknown[] = [record];
    while (pending.length) {
      const node = pending.pop();
      if (!node || typeof node !== "object") continue;
      if ("champions" in node && Array.isArray(node.champions)) {
        const ranks = node.champions.flatMap((value) => {
          const entry = champion.safeParse(value);
          if (!entry.success) return [];
          const { name, key, rank, tier, image_url } = entry.data;
          const src = image_url.startsWith("https://opgg-static.akamaized.net/meta/images/lol/")
            ? image_url
            : null;
          return [{ id: entry.data.champion_id, name, key, rank, tier, src }];
        });
        if (ranks.length) return ranks.sort((a, b) => a.rank - b.rank);
      }
      pending.push(...Object.values(node));
    }
  }
  throw new Error("Missing Mayhem champion tiers");
}

export function mayhemAugmentIcons(html: string, slug: string) {
  const page = readPage(html, mayhemUrl(slug, "augments"));
  const descriptions = new Map<string, string>();
  const template = document.createElement("template");
  for (const record of opggRecords(page, '"largeIcon":')) {
    if (!Array.isArray(record)) continue;
    for (const props of record) {
      if (!Array.isArray(props?.data)) continue;
      for (const entry of props.data) {
        if (typeof entry?.name !== "string" || typeof entry.desc !== "string") continue;
        template.innerHTML = entry.desc.replace(/<br\s*\/?\s*>/gi, " ");
        const description = template.content.textContent.trim().replace(/\s+/g, " ");
        if (description && !/[?@]/.test(description)) descriptions.set(entry.name, description);
      }
    }
  }

  return Array.from(
    page.querySelectorAll<HTMLImageElement>('li img[alt][src*="/aram-augment/"]'),
    guideIcon,
  )
    .filter((a) => a.name && a.src)
    .map((a) => ({ ...a, description: descriptions.get(a.name) }));
}

export function parseMayhemBuild(html: string, slug: string) {
  const page = readPage(html, mayhemUrl(slug));
  const augments = Array.from(
    page.querySelectorAll<HTMLImageElement>('li img[alt][src*="/aram-augment/"]'),
    guideIcon,
  ).filter((a) => a.name && a.src);
  const tables = Array.from(page.querySelectorAll("table"));
  function itemRows(caption: string) {
    const table = tables.find((t) => t.caption?.textContent.trim() === caption);
    return Array.from(table?.querySelectorAll("tbody tr") ?? [], (row) =>
      Array.from(
        row.querySelectorAll<HTMLImageElement>('td:first-child img[src*="/item/"]'),
        guideIcon,
      ),
    ).filter((row) => row.length);
  }
  const builds = itemRows("Builds Table").slice(0, 5);
  if (!builds.length && !augments.length) throw new Error("Missing Mayhem build");
  return {
    augments,
    builds,
    starter: itemRows("Items Table")[0] ?? [],
    boots: itemRows("Boots Table")[0] ?? [],
  };
}
