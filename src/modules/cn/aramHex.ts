import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { api, unwrap } from "@/lib/tauri";

export const rarities = ["silver", "gold", "prismatic"] as const;
export type Rarity = (typeof rarities)[number];
const snapshot = z.object({
  patch: z.string().regex(/^\d{1,3}\.\d{1,3}$/),
  seq: z.number().int().positive(),
  mode: z.literal("normal"),
  snapshot_at: z.string().datetime({ offset: true }),
  matches: z.number().int().positive(),
});
type Snapshot = z.infer<typeof snapshot>;
const hero = z.object({
  games: z.number().int().positive(),
  win_rate: z.number().min(0).max(1),
  rank: z.number().int().positive(),
});
const catalog = z.record(z.string(), z.object({ name: z.string(), rarity: z.enum(rarities) }));
const samples = z.record(
  z.string(),
  z.record(
    z.string(),
    z.object({
      games: z.number().int().nonnegative(),
      win_rate: z.number().min(0).max(1),
      low_sample: z.boolean().optional(),
    }),
  ),
);

const cache = { staleTime: 60 * 60 * 1000, retry: false } as const;
export const cnSnapshot = queryOptions({
  ...cache,
  queryKey: ["cn", "aramhex", "latest"],
  queryFn: async () => snapshot.parse(JSON.parse(unwrap(await api.cn.mayhemTable("latest")))),
});

async function table(name: string, patch?: string, seq?: number) {
  if (!patch || !seq) throw new Error("Missing AramHex version");
  return JSON.parse(unwrap(await api.cn.mayhemTable(name, patch, seq))) as unknown;
}

export function cnHeroStats(release?: Snapshot) {
  const { patch, seq } = release ?? {};
  return queryOptions({
    ...cache,
    queryKey: ["cn", "aramhex", patch, seq, "heroes"],
    enabled: !!release,
    queryFn: async () => z.record(z.string(), hero).parse(await table("heroes", patch, seq)),
  });
}

export function cnAugmentStats(release?: Snapshot, enabled = true) {
  const { patch, seq } = release ?? {};
  return queryOptions({
    ...cache,
    queryKey: ["cn", "aramhex", patch, seq, "augments"],
    enabled: enabled && !!release,
    queryFn: async () => {
      const [names, counts] = await Promise.all([
        table("augments", patch, seq),
        table("hero_augments", patch, seq),
      ]);
      return { catalog: catalog.parse(names), samples: samples.parse(counts) };
    },
  });
}

export function popularAugments(
  data: { catalog: z.infer<typeof catalog>; samples: z.infer<typeof samples> },
  heroId: number,
  rarity: Rarity,
) {
  return Object.entries(data.samples[heroId] ?? {})
    .flatMap(([id, entry]) => {
      const augment = data.catalog[id];
      return augment?.rarity === rarity && entry.games > 0
        ? [
            {
              id,
              name: augment.name,
              games: entry.games,
              winRate: entry.win_rate * 100,
              lowSample: entry.low_sample,
            },
          ]
        : [];
    })
    .sort((a, b) => b.games - a.games);
}
