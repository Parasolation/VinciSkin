import { DiamondIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components";
import { m } from "@/i18n";

import { cnQueries } from "../api/queries";
import { cnSnapshot, cnAugmentStats, popularAugments, rarities, type Rarity } from "../aramHex";
import { GuideImage } from "./CnGuideCards";

const tabs = {
  silver: { label: m.cn_mayhem_silver, color: "text-slate-300" },
  gold: { label: m.cn_mayhem_gold, color: "text-amber-300" },
  prismatic: { label: m.cn_mayhem_prismatic, color: "text-fuchsia-300" },
};
export function CnMayhemAugments({
  slug,
  heroId,
  total,
}: {
  slug: string;
  heroId?: number;
  total?: number;
}) {
  const [rarity, setRarity] = useState<Rarity>("silver");
  const release = useQuery(cnSnapshot);
  const stats = useQuery(cnAugmentStats(release.data, !!heroId));
  const icons = useQuery(cnQueries.mayhemIcons(slug));
  const artwork = new Map(icons.data?.map((a) => [a.name, a]));
  const rows = stats.data && heroId ? popularAugments(stats.data, heroId, rarity) : [];
  return (
    <section className="rounded-md bg-surface-800 p-2">
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="font-semibold">{m.cn_mayhem_augments()}</h3>
        <span className="text-fine text-surface-400">{m.cn_mayhem_games_held()}</span>
      </div>
      <div role="group" aria-label={m.cn_mayhem_augments()} className="mb-1 grid grid-cols-3 gap-1">
        {rarities.map((kind) => (
          <button
            type="button"
            key={kind}
            aria-pressed={rarity === kind}
            onClick={() => setRarity(kind)}
            className={`flex items-center justify-center gap-1 rounded border border-transparent bg-surface-900 py-1 font-semibold aria-pressed:border-current ${tabs[kind].color}`}
          >
            <DiamondIcon weight={rarity === kind ? "fill" : "regular"} />
            {tabs[kind].label()}
          </button>
        ))}
      </div>
      {rows.length > 0 ? (
        <ul
          key={rarity}
          className="grid max-h-[clamp(160px,28vh,330px)] grid-cols-2 content-start gap-1 overflow-y-auto"
        >
          {rows.map((a) => {
            const asset = artwork.get(a.name);
            const share = total ? ((100 * a.games) / total).toFixed(1) + "%" : undefined;
            return (
              <li
                key={a.id}
                title={share ? m.cn_mayhem_held_share({ rate: share }) : undefined}
                className="flex min-w-0 items-center gap-1.5 rounded bg-surface-900 p-1.5"
              >
                {asset ? (
                  <GuideImage entry={asset} className="size-8 shrink-0 rounded" />
                ) : (
                  <DiamondIcon
                    className={`size-8 shrink-0 p-1.5 ${tabs[rarity].color}`}
                    weight="duotone"
                  />
                )}
                <span className="min-w-0 leading-tight">
                  <strong className="block font-medium">{a.name}</strong>
                  <small className="text-fine text-surface-400 tabular-nums">
                    {m.cn_draft_games_label({ count: a.games.toLocaleString() })}
                  </small>
                </span>
              </li>
            );
          })}
        </ul>
      ) : stats.isError ? (
        <Button size="xs" onClick={() => void stats.refetch()}>
          {m.cn_draft_retry_action()}
        </Button>
      ) : (
        <p className="p-1 text-fine text-surface-400">
          {release.isLoading || stats.isLoading
            ? m.cn_mayhem_cn_loading()
            : m.cn_draft_empty_hint()}
        </p>
      )}
    </section>
  );
}
