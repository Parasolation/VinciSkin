import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button, ExternalLink, FormField } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, guideUrl } from "../draftGuide";
import { filterHeroes } from "../skins";
import { GuideImage } from "./CnGuideCards";

export function ChampionFace({ hero, size = "size-8" }: { hero: CnHero; size?: string }) {
  return (
    <GuideImage
      entry={{ name: hero.name, src: hero.portraitUrl }}
      className={`${size} shrink-0 rounded-md object-cover`}
    />
  );
}

/** Saved champion picks ranked against the designated opponent. */
export function CnDraftPool({
  heroes,
  ids,
  onToggle,
  target,
  enemies,
  lane,
}: {
  heroes: CnHero[];
  ids: number[];
  onToggle: (id: number) => void;
  target: CnHero | undefined;
  enemies: number[];
  lane: DraftLane;
}) {
  const [editing, setEditing] = useState(!ids.length);
  const [search, setSearch] = useState("");
  const slug = target?.alias.toLowerCase() ?? "";
  const counter = useQuery(cnQueries.counterTable(slug, lane));
  const rows = heroes
    .filter((h) => ids.includes(h.id))
    .map((hero) => ({
      hero,
      blocked: enemies.includes(hero.id),
      stat: counter.data?.rows[hero.alias.toLowerCase()],
    }))
    .sort(
      (a, b) =>
        Number(a.blocked) - Number(b.blocked) ||
        (b.stat?.winRate ?? -1) - (a.stat?.winRate ?? -1) ||
        (b.stat?.games ?? 0) - (a.stat?.games ?? 0),
    );
  const matches = editing ? filterHeroes(heroes, search) : [];
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-surface-100">
            {target ? m.cn_draft_pool_vs({ name: target.name }) : m.cn_draft_tab_pool()}
          </h2>
          <p className="text-fine text-surface-400">
            {m.cn_draft_saved_count({ count: ids.length })} · {m.cn_draft_filter_label()}{" "}
            {counter.data?.patch}
          </p>
        </div>
        <Button size="xs" compact aria-expanded={editing} onClick={() => setEditing(!editing)}>
          {editing ? m.cn_draft_done() : m.cn_draft_edit_pool()}
        </Button>
      </div>
      {editing && (
        <div className="space-y-2 rounded-md border border-surface-veil bg-surface-800 p-2">
          {!ids.length && <p className="text-xs text-surface-300">{m.cn_draft_pool_intro()}</p>}
          <FormField
            aria-label={m.cn_hero_search_placeholder()}
            placeholder={m.cn_hero_search_placeholder()}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="grid max-h-40 grid-cols-5 gap-1 overflow-y-auto">
            {matches.map((hero) => (
              <Button
                key={hero.id}
                variant={ids.includes(hero.id) ? "duotone" : "ghost"}
                aria-label={hero.name}
                aria-pressed={ids.includes(hero.id)}
                className="h-auto min-w-0 flex-col gap-1 p-1"
                onClick={() => onToggle(hero.id)}
              >
                <ChampionFace hero={hero} />
                <span className="max-w-full truncate text-fine">{hero.name}</span>
              </Button>
            ))}
          </div>
          {!matches.length && <p className="text-xs">{m.cn_heroes_empty()}</p>}
        </div>
      )}
      {!target && <p className="text-xs text-surface-400">{m.cn_draft_target_hint()}</p>}
      {target && counter.isError && (
        <Button size="xs" onClick={() => void counter.refetch()}>
          {m.cn_draft_retry_action()}
        </Button>
      )}
      {!!rows.length && (
        <div className="overflow-hidden rounded-md bg-surface-800">
          <div className="grid grid-cols-[1fr_7rem_4rem] bg-surface-700 px-3 py-2 text-fine text-surface-300">
            <span>{m.cn_draft_pool_lookup()}</span>
            <span className="text-right">{m.cn_draft_pool_win()}</span>
            <span className="text-right">{m.cn_draft_sample()}</span>
          </div>
          {rows.map(({ hero, stat, blocked }) => (
            <div
              key={hero.id}
              className="grid grid-cols-[1fr_7rem_4rem] items-center border-t border-surface-veil px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <ChampionFace hero={hero} />
                <span className="truncate text-xs">{hero.name}</span>
                {stat && !blocked && (
                  <span
                    aria-hidden
                    className="relative mx-2 h-1.5 max-w-48 min-w-6 flex-1 overflow-hidden rounded-full bg-surface-700"
                  >
                    <span
                      className={
                        stat.winRate >= 50
                          ? "block h-full bg-accent-400"
                          : "block h-full bg-danger-text"
                      }
                      style={{ width: stat.winRate + "%" }}
                    />
                    <span className="absolute inset-y-0 left-1/2 w-px bg-surface-100" />
                  </span>
                )}
              </div>
              <div className="text-right">
                {blocked ? (
                  <span className="text-fine text-surface-400">
                    {m.cn_draft_unavailable_pick()}
                  </span>
                ) : stat ? (
                  <strong className={stat.winRate >= 50 ? "text-accent-400" : "text-danger-text"}>
                    {stat.winRate.toFixed(2)}%
                  </strong>
                ) : (
                  <span className="text-fine text-surface-400">
                    {target && counter.isSuccess ? m.cn_draft_missing() : "—"}
                  </span>
                )}
              </div>
              <div className="text-right text-xs tabular-nums">
                {stat && !blocked ? stat.games.toLocaleString() : "—"}
                {stat && !blocked && stat.games < 100 && (
                  <small className="block text-surface-400">{m.cn_draft_small()}</small>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {target &&
        (counter.isFetching ? (
          <p role="status" className="text-xs">
            {m.cn_draft_loading_hint()}
          </p>
        ) : (
          <ExternalLink className="text-xs" href={guideUrl(slug, lane, undefined, "counters")}>
            {m.cn_draft_pool_source()}
          </ExternalLink>
        ))}
    </section>
  );
}
