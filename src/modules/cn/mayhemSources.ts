import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api, unwrap } from "@/lib/tauri";

import type { Rarity } from "./aramHex";
import { readPage } from "./draftGuide";

export type Reference = "aramhex" | "alun" | "hexdata";
export function referenceUrl(source: Reference, slug: string, id?: number) {
  if (source === "alun") return "https://alunhex.com/heroes/" + encodeURIComponent(slug) + "/";
  if (source === "hexdata")
    return "https://hexdata.com.cn/hero/" + id + "-" + encodeURIComponent(slug);
  return "https://aramhex.com/data/hero/" + encodeURIComponent(slug) + "/";
}

const entry = z.object({
  augmentID: z.coerce.number().int().positive(),
  name_cn: z.string(),
  large_Icon: z.string().startsWith("https://game.gtimg.cn/images/lol/act/img/"),
  level: z.enum(["kSilver", "kGold", "kPrismatic"]),
  tooltip: z.string().optional(),
});
const level = { kSilver: "silver", kGold: "gold", kPrismatic: "prismatic" } as const;
export function parseAugmentAssets(json: string) {
  const raw: unknown = JSON.parse(json);
  if (!Array.isArray(raw)) throw new Error("Missing Tencent augment catalog");
  return raw.flatMap((row) => {
    const r = entry.safeParse(row);
    if (!r.success) return [];
    const a = r.data;
    return [
      {
        id: String(a.augmentID),
        name: a.name_cn,
        src: a.large_Icon,
        rarity: level[a.level],
        description: a.tooltip,
      },
    ];
  });
}
export const augmentAssets = queryOptions({
  queryKey: ["cn", "mayhem", "tencent-icons"],
  queryFn: async () => parseAugmentAssets(unwrap(await api.cn.mayhemReference("icons"))),
  staleTime: 3600000,
  retry: false,
});

export function parseHexdataRanks(html: string) {
  const page = readPage(html, "https://hexdata.com.cn/heroes");
  const entries = Array.from(page.querySelectorAll("tbody tr")).flatMap((row) => {
    const anchor = row.querySelector("td a");
    const match = anchor?.getAttribute("href")?.match(/^\/hero\/(\d+)-([a-z0-9]+)$/);
    const label = anchor?.textContent.trim();
    const metrics = row
      .querySelector("td:nth-child(2)")
      ?.textContent.trim()
      .match(/^胜率\s*([\d.]+)%\s*·\s*样本\s*([\d,]+)$/);
    if (!match || !metrics || !label) return [];
    const win = Number(metrics[1]),
      games = Number(metrics[2].replaceAll(",", ""));
    if (!Number.isFinite(win) || win < 0 || win > 100 || !Number.isSafeInteger(games) || games < 1)
      return [];
    return [{ id: Number(match[1]), key: match[2], name: label.split("（")[0], label, win, games }];
  });
  if (!entries.length) throw new Error("Missing Hexdata champion rankings");
  const description = page.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
  const text = page.querySelector("main")?.textContent ?? description;
  return {
    entries,
    patch: text.match(/Patch\s*(\d+\.\d+)/i)?.[1],
    date: text.match(/数据日期\s*(\d{4}-\d{2}-\d{2})/)?.[1],
  };
}

export const hexdataRanks = queryOptions({
  queryKey: ["cn", "mayhem", "hexdata-ranks"],
  queryFn: async () => parseHexdataRanks(unwrap(await api.cn.mayhemReference("hexdata-ranks"))),
  staleTime: 3600000,
  retry: false,
});

export interface AugmentRow {
  id?: string;
  name: string;
  rarity?: Rarity;
  games: number;
  winRate: number;
  src?: string;
  lowSample?: boolean;
  hexScore?: number;
}
const MIN_AUGMENT_GAMES = 250;

/** One tier's source observations, with the preferred source winning duplicate matches. */
export function rankAugments(rows: AugmentRow[], source: Reference, alun: AugmentRow[] = []) {
  const seenNames = new Set<string>();
  const seenIds = new Set<string>();
  const ranked: (AugmentRow & { source: Reference; lowSample: boolean })[] = [];
  for (const [provider, entries] of [
    [source, rows],
    ["alun", alun],
  ] as const) {
    for (const row of entries) {
      const name = row.name.normalize("NFKC").replace(/\s/g, "").toLowerCase();
      const duplicate = seenNames.has(name) || (row.id && seenIds.has(row.id));
      seenNames.add(name);
      if (row.id) seenIds.add(row.id);
      if (duplicate) continue;

      ranked.push({
        ...row,
        source: provider,
        lowSample: !!row.lowSample || row.games < MIN_AUGMENT_GAMES,
      });
    }
  }

  return ranked.sort(
    (a, b) =>
      Number(a.lowSample) - Number(b.lowSample) ||
      b.winRate - a.winRate ||
      b.games - a.games ||
      a.name.localeCompare(b.name, "zh-CN"),
  );
}

export function parseReference(
  html: string,
  source: Exclude<Reference, "aramhex">,
  slug: string,
  heroId?: number,
) {
  const d = readPage(html, referenceUrl(source, slug, heroId));
  const rows: AugmentRow[] = [];
  for (const tr of d.querySelectorAll("tbody tr")) {
    const cells = tr.querySelectorAll("td");
    const first = cells[0]?.querySelector("a");
    const name = source === "alun" ? tr.getAttribute("data-name") : first?.textContent.trim();
    const id = first?.getAttribute("href")?.match(/^\/augment\/(\d+)-/)?.[1];
    if (!name || (source === "hexdata" && !id)) continue;
    const rate = cells[source === "alun" ? 3 : 2]?.textContent.trim();
    const count = cells[source === "alun" ? 5 : 3]?.textContent.trim().replaceAll(",", "");
    if (!rate || !/^\d+(?:\.\d+)?%$/.test(rate) || !count || !/^\d+$/.test(count)) continue;
    const winRate = parseFloat(rate),
      games = Number(count);
    if (winRate > 100 || games < 1) continue;
    const raw = tr.getAttribute("data-rar");
    const rarity =
      raw === "prism" ? "prismatic" : raw === "silver" || raw === "gold" ? raw : undefined;
    const img = tr.querySelector("img")?.getAttribute("src");
    const src =
      img && /^\/assets\/v3\/aug\/[a-z0-9_%-]+\.webp$/i.test(img)
        ? "https://alunhex.com" + img
        : undefined;
    const score = source === "hexdata" ? cells[1]?.textContent.trim() : "";
    const hexScore = score && /^\d+(?:\.\d+)?$/.test(score) ? Number(score) : undefined;
    rows.push({
      id,
      name,
      rarity,
      winRate,
      games,
      src,
      hexScore,
      lowSample: games < MIN_AUGMENT_GAMES,
    });
  }
  if (!rows.length) throw new Error("Missing champion augment statistics");
  const text = d.querySelector("main")?.textContent ?? "";
  return {
    rows,
    date: text.match(/(?:截至|数据日期)\s*(\d{4}-\d{2}-\d{2})/)?.[1],
    patch: text.match(/(?:Patch\s+|统计\s*·\s*每日更新\s*)(\d+\.\d+)/i)?.[1],
  };
}
export function referenceQuery(source: Reference, slug: string, heroId?: number) {
  return queryOptions({
    queryKey: ["cn", "mayhem", "reference", source, slug, heroId],
    enabled: !!slug && source !== "aramhex" && (source !== "hexdata" || !!heroId),
    queryFn: async () => {
      if (source === "aramhex") throw new Error("Expected reference site");
      return parseReference(
        unwrap(await api.cn.mayhemReference(source, slug, heroId)),
        source,
        slug,
        heroId,
      );
    },
    staleTime: 3600000,
    retry: false,
  });
}
