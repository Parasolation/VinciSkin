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
  const active = source === "aramhex" ? stats : external;
  return (
    <section className="flex flex-col rounded-md bg-surface-800 p-2 has-[li:nth-child(3)]:grow">
      <div className="mb-1.5 flex items-center justify-between">
        <h3 className="font-semibold">{m.cn_mayhem_augments()}</h3>
        <div className="flex items-center gap-1.5">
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
      {rows.length > 0 ? (
        <ul
          key={source + rarity}
          className="flex max-h-[clamp(230px,59vh,720px)] flex-1 flex-col gap-1.5 overflow-y-auto"
        >
          {rows.map((a) => {
            const asset = byId.get(a.id ?? "") ?? byName.get(a.name);
            const tile = localById.get(a.id ?? asset?.id ?? "") ?? localByName.get(a.name);
            const description = artwork.get(a.name)?.description ?? asset?.description;
            const urls = [asset?.src, a.src, artwork.get(a.name)?.src].filter(
              (s): s is string => !!s,
            );
            return (
              <li
                key={a.id ?? a.name}
                title={[
                  description,
                  source === "aramhex" &&
                    total &&
                    m.cn_mayhem_held_share({ rate: ((100 * a.games) / total).toFixed(1) + "%" }),
                ]
                  .filter(Boolean)
                  .join("\n")}
                className="flex min-w-0 shrink-0 grow flex-col justify-center gap-1.5 rounded bg-surface-900 px-2.5 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <AugmentArt name={a.name} tile={tile?.index} sources={urls} />
                  <div className="min-w-0 flex-1">
                    <strong className="block text-sm font-semibold">{a.name}</strong>
                    {a.hexScore !== undefined && (
                      <span className="text-fine text-surface-400">HexScore {a.hexScore}</span>
                    )}
                  </div>
                  <span className="shrink-0 text-right leading-tight">
                    <strong className="block text-xs text-accent-400 tabular-nums">
                      {m.cn_draft_winrate_label()}{" "}
                      {a.winRate.toLocaleString(undefined, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 2,
                      })}
                      %
                    </strong>
                    <small className="text-fine text-surface-400 tabular-nums">
                      {m.cn_draft_games_label({ count: a.games.toLocaleString() })}
                      {a.lowSample && (
                        <span className="ml-1 text-amber-300">{m.cn_mayhem_small()}</span>
                      )}
                    </small>
                  </span>
                </div>
                {description && (
                  <p className="line-clamp-2 text-xs leading-snug text-surface-300">
                    {description}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      ) : active.isError ? (
        <Button size="xs" onClick={() => void active.refetch()}>
          {m.cn_draft_retry_action()}
        </Button>
      ) : (
        <p className="p-1 text-fine text-surface-400">
          {active.isLoading || (source === "aramhex" && release.isLoading)
            ? m.cn_mayhem_cn_loading()
            : m.cn_draft_empty_hint()}
        </p>
      )}
    </section>
  );
}
