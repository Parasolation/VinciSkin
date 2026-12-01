import { DiamondIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import atlasEntries from "@/assets/mayhem-augments.json";
import atlas from "@/assets/mayhem-augments.png";
import { Button, ExternalLink } from "@/components";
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
import {
  augmentAssets,
  referenceUrl,
  referenceQuery,
  type Reference,
  type AugmentRow,
} from "../mayhemSources";

const tabs = {
  silver: { label: m.cn_mayhem_silver, color: "text-slate-300" },
  gold: { label: m.cn_mayhem_gold, color: "text-amber-300" },
  prismatic: { label: m.cn_mayhem_prismatic, color: "text-fuchsia-300" },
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

export function CnMayhemAugments({ slug, heroId }: { slug: string; heroId?: number }) {
  const [rarity, setRarity] = useState<Rarity>("silver");
  const [source, setSource] = useState<Reference>("hexdata");
  const external = useQuery(referenceQuery(source, slug, heroId));
  const more = useQuery({
    ...referenceQuery("alun", slug, heroId),
    enabled: source === "hexdata" && !!slug,
  });
  const [search, setSearch] = useState("");
  const assets = useQuery(augmentAssets);
  const release = useQuery({ ...cnSnapshot, enabled: source === "aramhex" });
  const national = useQuery({
    ...cnHeroStats(release.data),
    enabled: source === "aramhex" && !!release.data,
  });
  const total = heroId ? national.data?.[heroId]?.games : undefined;
  const stats = useQuery(cnAugmentStats(release.data, !!heroId && source === "aramhex"));
  const icons = useQuery(cnQueries.mayhemIcons(slug));
  const artwork = new Map(icons.data?.map((a) => [a.name, a]));
  const byId = new Map(assets.data?.map((a) => [a.id, a]));
  const byName = new Map(assets.data?.map((a) => [a.name, a]));
  const rows: AugmentRow[] =
    source === "aramhex"
      ? stats.data && heroId
        ? popularAugments(stats.data, heroId, rarity)
        : []
      : (external.data?.rows.filter(
          (a) =>
            (a.rarity ??
              byId.get(a.id ?? "")?.rarity ??
              localById.get(a.id ?? "")?.rarity ??
              stats.data?.catalog[a.id ?? ""]?.rarity) === rarity,
        ) ?? []);
  const nameKey = (a: AugmentRow) => a.name.normalize("NFKC").replace(/\s/g, "").toLowerCase();
  const seen = new Set(rows.map(nameKey));
  const extra =
    source === "hexdata"
      ? (more.data?.rows.filter((a) => a.rarity === rarity && !seen.has(nameKey(a))) ?? [])
      : [];
  const term = search.trim().toLowerCase();
  const groups = [
    { source, rows },
    { source: "alun" as const, rows: extra },
  ].map((group) => ({
    ...group,
    rows: group.rows.filter((a) => a.name.toLowerCase().includes(term)),
  }));
  const hasRows = groups.some((group) => group.rows.length > 0);
  const active = source === "aramhex" ? stats : external;
  return (
    <section className="flex flex-col rounded-md bg-surface-800 p-2 has-[li:nth-child(3)]:grow min-[550px]:has-[li:nth-child(3)]:min-h-[260px] min-[550px]:has-[li:nth-child(3)]:basis-0">
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <h3 className="font-semibold">{m.cn_mayhem_augments()}</h3>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={m.cn_mayhem_search()}
          placeholder={m.cn_mayhem_search()}
          className="w-20 min-w-0 rounded border border-surface-veil bg-surface-900 px-1.5 py-0.5 text-fine"
        />
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-fine text-surface-400">
            {source === "aramhex"
              ? release.data?.snapshot_at.slice(5, 10)
              : external.data?.date?.slice(5)}
          </span>
          <select
            value={source}
            aria-label={m.cn_mayhem_data_source()}
            onChange={(e) => setSource(e.target.value as Reference)}
            className="rounded border border-surface-veil bg-surface-900 px-1 py-0.5 text-fine"
          >
            <option value="aramhex">AramHex</option>
            <option value="alun">{m.cn_mayhem_alun()}</option>
            <option value="hexdata">Hexdata</option>
          </select>
          <ExternalLink href={referenceUrl(source, slug, heroId)} className="text-fine">
            {m.cn_mayhem_source_page()}
          </ExternalLink>
        </div>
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
      {hasRows ? (
        <div
          key={source + rarity + term}
          className="max-h-[clamp(240px,54vh,680px)] min-h-[180px] flex-1 space-y-1 overflow-y-auto min-[550px]:max-h-none"
        >
          {groups.map(
            (group, index) =>
              group.rows.length > 0 && (
                <div key={index}>
                  {index > 0 && (
                    <div className="flex items-center gap-2 py-1 text-fine text-surface-400">
                      <ExternalLink href={referenceUrl("alun", slug, heroId)}>
                        {m.cn_mayhem_alun()}
                      </ExternalLink>
                      {more.data?.date && <span>{more.data.date}</span>}
                    </div>
                  )}
                  <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(146px,100%),1fr))] gap-1">
                    {group.rows.map((a) => {
                      const asset = byId.get(a.id ?? "") ?? byName.get(a.name);
                      const tile =
                        localById.get(a.id ?? asset?.id ?? "") ?? localByName.get(a.name);
                      const art = artwork.get(a.name);
                      const urls = [asset?.src, a.src, art?.src].filter((s): s is string => !!s);
                      return (
                        <li
                          key={a.id ?? a.name}
                          className="flex min-w-0 items-center gap-1.5 rounded bg-surface-900 px-1.5 py-1"
                          title={[
                            a.name,
                            art?.description ?? asset?.description,
                            a.hexScore !== undefined && "HexScore " + a.hexScore,
                            group.source === "aramhex" &&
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
                            <span className="block text-xs font-semibold text-accent-400 tabular-nums">
                              {m.cn_draft_winrate_label()}{" "}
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
              ),
          )}
        </div>
      ) : term &&
        (rows.length > 0 || extra.length > 0) &&
        !(source === "hexdata" && more.isLoading) ? (
        <p className="p-1 text-fine text-surface-400">{m.cn_mayhem_no_matches()}</p>
      ) : active.isError ? (
        <Button size="xs" onClick={() => void active.refetch()}>
          {m.cn_draft_retry_action()}
        </Button>
      ) : (
        <p className="p-1 text-fine text-surface-400">
          {active.isLoading ||
          (source === "hexdata" && more.isLoading) ||
          (source === "aramhex" && release.isLoading)
            ? m.cn_mayhem_cn_loading()
            : m.cn_draft_empty_hint()}
        </p>
      )}
      {source === "hexdata" && more.isError && (
        <Button size="xs" variant="ghost" onClick={() => void more.refetch()}>
          {m.cn_mayhem_alun()} · {m.cn_draft_retry_action()}
        </Button>
      )}
    </section>
  );
}
