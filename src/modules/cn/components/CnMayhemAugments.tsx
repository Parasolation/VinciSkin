import { DiamondIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import atlasEntries from "@/assets/mayhem-augments.json";
import atlas from "@/assets/mayhem-augments.png";
import { Button } from "@/components";
import { m } from "@/i18n";

import { cnQueries } from "../api/queries";
import {
  cnSnapshot,
  cnHeroStats,
  cnAugmentStats,
  popularAugments,
  rarities,
  type Rarity,
} from "../aramHex";
import { augmentAssets, rankAugments, referenceQuery, type AugmentRow } from "../mayhemSources";

const tabs = {
  silver: {
    label: m.cn_mayhem_silver,
    color: "text-slate-300 aria-pressed:border-slate-300/60 aria-pressed:bg-slate-400/15",
  },
  gold: {
    label: m.cn_mayhem_gold,
    color: "text-amber-300 aria-pressed:border-amber-400/60 aria-pressed:bg-amber-500/15",
  },
  prismatic: {
    label: m.cn_mayhem_prismatic,
    color: "text-fuchsia-300 aria-pressed:border-fuchsia-400/60 aria-pressed:bg-fuchsia-500/15",
  },
};
const side = Math.ceil(Math.sqrt(atlasEntries.length));
const localIcons = atlasEntries.map((a, index) => ({ ...a, index }));
const localById = new Map(localIcons.map((a) => [a.id, a]));
const localByName = new Map(localIcons.map((a) => [a.name, a]));

function AugmentArt({ name, tile, sources }: { name: string; tile?: number; sources: string[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  if (tile !== undefined) {
    return (
      <span
        role="img"
        aria-label={name}
        className="size-10 shrink-0 rounded bg-surface-950"
        style={{
          backgroundImage: `url(${atlas})`,
          backgroundSize: `${side * 100}% ${side * 100}%`,
          backgroundPosition: `${((tile % side) / (side - 1)) * 100}% ${(Math.floor(tile / side) / (side - 1)) * 100}%`,
        }}
      />
    );
  }

  const src = sources.find((url) => !failed.includes(url));
  return src ? (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      className="size-10 shrink-0 rounded bg-surface-950 object-contain"
      onError={() => setFailed((old) => [...old, src])}
    />
  ) : (
    <span
      aria-label={name}
      className="grid size-10 shrink-0 place-items-center rounded bg-surface-950"
    >
      {name.slice(0, 1)}
    </span>
  );
}

export function CnMayhemAugments({
  slug,
  heroId,
  desktop = false,
}: {
  slug: string;
  heroId?: number;
  desktop?: boolean;
}) {
  const [rarity, setRarity] = useState<Rarity>("silver");
  const external = useQuery(referenceQuery("hexdata", slug, heroId));
  const more = useQuery(referenceQuery("alun", slug, heroId));
  const fallback = !!heroId && external.isError && more.isError;
  const [search, setSearch] = useState("");
  const assets = useQuery(augmentAssets);
  const release = useQuery({ ...cnSnapshot, enabled: fallback });
  const national = useQuery({
    ...cnHeroStats(release.data),
    enabled: fallback && !!release.data,
  });
  const total = heroId ? national.data?.[heroId]?.games : undefined;
  const stats = useQuery(cnAugmentStats(release.data, fallback));
  const icons = useQuery(cnQueries.mayhemIcons(slug));
  const artwork = new Map(icons.data?.map((a) => [a.name, a]));
  const byId = new Map(assets.data?.map((a) => [a.id, a]));
  const byName = new Map(assets.data?.map((a) => [a.name, a]));
  const alunRarity = new Map(more.data?.rows.map((a) => [a.name, a.rarity]));
  const rows: AugmentRow[] = fallback
    ? stats.data && heroId
      ? popularAugments(stats.data, heroId, rarity)
      : []
    : (external.data?.rows.filter(
        (a) =>
          (a.rarity ??
            byId.get(a.id ?? "")?.rarity ??
            localById.get(a.id ?? "")?.rarity ??
            stats.data?.catalog[a.id ?? ""]?.rarity ??
            alunRarity.get(a.name)) === rarity,
      ) ?? []);
  const extra = more.data?.rows.filter((a) => a.rarity === rarity);
  const ranked = rankAugments(rows, fallback ? "aramhex" : "hexdata", extra);
  const term = search.trim().toLowerCase();
  const visible = ranked.filter((a) => a.name.toLowerCase().includes(term));
  const sourceNotes = {
    alun: [m.cn_mayhem_alun(), more.data?.date].filter(Boolean).join(" · "),
    hexdata: ["Hexdata", external.data?.date].filter(Boolean).join(" · "),
    aramhex: ["AramHex", release.data?.snapshot_at.slice(0, 10)].filter(Boolean).join(" · "),
  };
  const loading =
    external.isLoading || more.isLoading || (fallback && (release.isLoading || stats.isLoading));
  const failed = external.isError || more.isError;
  return (
    <section className="flex flex-col rounded-lg border border-surface-veil/70 bg-surface-800/85 p-2.5 shadow-xs has-[li:nth-child(3)]:grow min-[550px]:has-[li:nth-child(3)]:min-h-[260px] min-[550px]:has-[li:nth-child(3)]:basis-0">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <h3 className="font-semibold text-surface-100">{m.cn_mayhem_augments()}</h3>
        {desktop && (
          <span className="border-l border-surface-veil pl-2 text-fine text-surface-400">
            {m.cn_draft_winrate_label()}
          </span>
        )}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={m.cn_mayhem_search()}
          placeholder={m.cn_mayhem_search()}
          className="ml-auto w-28 min-w-0 rounded-md border border-surface-veil/70 bg-surface-900/90 px-2 py-1 text-fine transition focus:border-accent-400/70 focus:outline-none"
        />
      </div>
      <div role="group" aria-label={m.cn_mayhem_augments()} className="mb-2 grid grid-cols-3 gap-1.5">
        {rarities.map((kind) => (
          <button
            type="button"
            key={kind}
            aria-pressed={rarity === kind}
            onClick={() => setRarity(kind)}
            className={`flex items-center justify-center gap-1 rounded-md border border-surface-veil/50 bg-surface-900/80 py-1 font-semibold transition hover:bg-surface-900 ${tabs[kind].color}`}
          >
            <DiamondIcon weight={rarity === kind ? "fill" : "regular"} />
            {tabs[kind].label()}
          </button>
        ))}
      </div>
      {visible.length > 0 ? (
        <div
          key={rarity + term}
          className="max-h-[clamp(240px,54vh,680px)] min-h-[180px] flex-1 space-y-1 overflow-y-auto min-[550px]:max-h-none"
        >
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(146px,100%),1fr))] gap-1">
            {visible.map((a) => {
              const asset = byId.get(a.id ?? "") ?? byName.get(a.name);
              const tile = localById.get(a.id ?? asset?.id ?? "") ?? localByName.get(a.name);
              const art = artwork.get(a.name);
              const urls = [asset?.src, a.src, art?.src].filter((s): s is string => !!s);
              return (
                <li
                  key={a.id ?? a.name}
                  className="flex min-w-0 items-center gap-2 rounded-md border border-surface-veil/50 bg-surface-900/75 px-2 py-1.5 transition hover:border-accent-400/40 hover:bg-surface-900"
                  title={[
                    a.name,
                    sourceNotes[a.source],
                    art?.description ?? asset?.description,
                    a.hexScore !== undefined && "HexScore " + a.hexScore,
                    a.source === "aramhex" &&
                      total &&
                      m.cn_mayhem_held_share({
                        rate: ((100 * a.games) / total).toFixed(1) + "%",
                      }),
                  ]
                    .filter(Boolean)
                    .join("\n")}
                >
                  <AugmentArt name={a.name} tile={tile?.index} sources={urls} />
                  <div className="min-w-0 leading-tight">
                    <strong className="block truncate font-semibold">{a.name}</strong>
                    <span
                      className={`block text-xs font-semibold tabular-nums ${
                        a.winRate >= 53
                          ? "text-emerald-300"
                          : desktop
                            ? "text-accent-300"
                            : "text-accent-400"
                      }`}
                    >
                      {!desktop && m.cn_draft_winrate_label() + " "}
                      {a.winRate.toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 2,
                      })}
                      %
                    </span>
                    <small className="block text-fine text-surface-400 tabular-nums">
                      {m.cn_draft_games_label({ count: a.games.toLocaleString() })}
                      {a.lowSample && (
                        <span className="ml-1 text-amber-300">{m.cn_mayhem_small()}</span>
                      )}
                    </small>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : term && ranked.length > 0 && !loading ? (
        <p className="p-1 text-fine text-surface-400">{m.cn_mayhem_no_matches()}</p>
      ) : failed && !loading ? (
        <Button
          size="xs"
          onClick={() => {
            if (external.isError && heroId) void external.refetch();
            if (more.isError) void more.refetch();
            if (release.isError && fallback) void release.refetch();
            if (stats.isError && fallback && release.data) void stats.refetch();
          }}
        >
          {m.cn_draft_retry_action()}
        </Button>
      ) : (
        <p className="p-1 text-fine text-surface-400">
          {loading ? m.cn_mayhem_cn_loading() : m.cn_draft_empty_hint()}
        </p>
      )}
    </section>
  );
}
