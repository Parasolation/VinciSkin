import { queryOptions } from "@tanstack/react-query";

import {
  api,
  type AppError,
  type ChampionSwap,
  type CnHeroRoster,
  unwrap,
  type CnHeroSkins,
  type PackSwap,
} from "@/lib/tauri";
import { queryFn, queryFnWithArgs } from "@/utils/query";

import { type DraftLane, parseCounterTable, parseDraftGuide } from "../draftGuide";
import { mayhemAugmentIcons, parseMayhemBuild, parseMayhemRanks } from "../mayhemGuide";

/** Query keys for the Chinese client's catalog. */
export const cnKeys = {
  heroes: () => ["cn", "heroes"] as const,
  heroSkins: (heroId: number) => ["cn", "heroSkins", heroId] as const,
  swaps: () => ["cn", "swaps"] as const,
  packs: () => ["cn", "packs"] as const,
} as const;

/* Both tables change only with a patch, and a champion's skins are read from one
   file that does not change between patches either, so an answer stands for an
   hour rather than being re-asked on every visit. */
const TABLE_STALE_MS = 60 * 60 * 1000;

/** What the Chinese client's own tables answer. */
export const cnQueries = {
  overlayStatus: () =>
    queryOptions({
      queryKey: ["cn", "overlay", "status"],
      queryFn: queryFn(api.cn.autoStatus),
      refetchInterval: 1000,
      refetchIntervalInBackground: true,
    }),

  mayhemRanks: () =>
    queryOptions({
      queryKey: ["cn", "opgg-mayhem", "ranks"],
      queryFn: async () => parseMayhemRanks(unwrap(await api.cn.mayhemPage())),
      staleTime: TABLE_STALE_MS,
      retry: false,
    }),
  mayhemIcons: (slug: string) =>
    queryOptions({
      queryKey: ["cn", "opgg-mayhem", "augment-icons", slug],
      enabled: !!slug,
      queryFn: async () => mayhemAugmentIcons(unwrap(await api.cn.mayhemPage(slug, true)), slug),
      staleTime: TABLE_STALE_MS,
      retry: false,
    }),
  mayhemBuild: (slug: string) =>
    queryOptions({
      queryKey: ["cn", "opgg-mayhem", "build", slug],
      enabled: !!slug,
      queryFn: async () => parseMayhemBuild(unwrap(await api.cn.mayhemPage(slug)), slug),
      staleTime: TABLE_STALE_MS,
      retry: false,
    }),

  counterTable: (slug: string, lane: DraftLane) =>
    queryOptions({
      queryKey: ["cn", "opgg-counters", slug, lane],
      enabled: !!slug,
      queryFn: async () =>
        parseCounterTable(unwrap(await api.cn.draftPage(slug, lane, true)), slug, lane),
      staleTime: 30 * 60 * 1000,
      gcTime: 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: false,
    }),

  draftGuide: (slug: string, lane: DraftLane, opponent?: string) =>
    queryOptions({
      queryKey: opponent ? ["cn", "opgg", slug, lane, opponent] : ["cn", "opgg", slug, lane],
      enabled: !!slug,
      queryFn: async () =>
        parseDraftGuide(
          unwrap(await api.cn.draftPage(slug, lane, false, opponent)),
          slug,
          lane,
          opponent,
        ),
      staleTime: 30 * 60 * 1000,
      gcTime: 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: false,
    }),

  /* No champion is picked yet, so this is the screen's first request and the
     one that says which patch the tables are on. */
  heroes: () =>
    queryOptions<CnHeroRoster, AppError>({
      queryKey: cnKeys.heroes(),
      queryFn: queryFn(api.cn.heroes),
      staleTime: TABLE_STALE_MS,
      retry: false,
    }),

  /* Idle until a champion is picked, because the CDN serves one file per
     champion and asking for all of them would be one request per champion. */
  heroSkins: (heroId: number | null) =>
    queryOptions<CnHeroSkins, AppError>({
      queryKey: cnKeys.heroSkins(heroId ?? 0),
      queryFn: queryFnWithArgs(api.cn.heroSkins, heroId ?? 0),
      enabled: heroId !== null,
      staleTime: TABLE_STALE_MS,
      retry: false,
    }),

  /* What this machine has written into the game, which a swap changes and the
     game itself can change under the record, so it is asked rather than assumed
     and stands only for as long as the page is open. */
  swaps: () =>
    queryOptions<ChampionSwap[], AppError>({
      queryKey: cnKeys.swaps(),
      queryFn: queryFn(api.cn.staticSwaps),
      staleTime: 0,
      retry: false,
    }),

  /* What packs have been written into the game, asked for the same reason the
     swaps are: the game can change a file under the record. */
  packs: () =>
    queryOptions<PackSwap[], AppError>({
      queryKey: cnKeys.packs(),
      queryFn: queryFn(api.cn.skinPacks),
      staleTime: 0,
      retry: false,
    }),
} as const;
