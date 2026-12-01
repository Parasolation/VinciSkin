import { useQuery } from "@tanstack/react-query";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, guideUrl } from "../draftGuide";
import { ChampionFace } from "./CnDraftPool";
import { GuideImage, ItemCard, RuneCard } from "./CnGuideCards";

/** The local champion's filtered OP.GG build against the selected lane opponent. */
export function CnDraftMatchup({
  own,
  target,
  lane,
}: {
  own: CnHero | null;
  target: CnHero | undefined;
  lane: DraftLane;
}) {
  const slug = own?.alias.toLowerCase() ?? "";
  const opponent = target?.alias.toLowerCase();
  const matchup = useQuery(cnQueries.draftGuide(opponent ? slug : "", lane, opponent));
  const counters = useQuery(cnQueries.counterTable(slug ? (opponent ?? "") : "", lane));
  if (!own || !target)
    return (
      <p className="rounded-md bg-surface-800 p-3 text-xs text-surface-300">
        {!own ? m.cn_draft_own_hint() : m.cn_draft_target_hint()}
      </p>
    );
  const stat = counters.data?.rows[slug];
  const guide = matchup.data;
  const firstItem = guide?.core.icons[0];
  return (
    <div className="@container space-y-2">
      <section className="overflow-hidden rounded-md border border-surface-veil bg-surface-800">
        <div className="flex items-center justify-between gap-2 bg-surface-700 px-3 py-1.5 text-fine text-surface-300">
          <span>
            {m.cn_draft_filter_label()} {guide?.patch ?? counters.data?.patch}
          </span>
          <ExternalLink href={guideUrl(slug, lane, opponent)}>
            {m.cn_draft_pair_source()}
          </ExternalLink>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-3">
          <div className="flex min-w-0 items-center gap-2">
            <ChampionFace hero={own} size="size-10" />
            <b className="truncate text-xs">{own.name}</b>
          </div>
          <div className="text-center">
            {stat ? (
              <>
                <strong
                  className={`block text-lg leading-tight tabular-nums ${stat.winRate >= 50 ? "text-accent-400" : "text-danger-text"}`}
                >
                  {stat.winRate.toFixed(2)}%
                </strong>
                <span className="text-fine text-surface-400">
                  {m.cn_draft_games_label({ count: stat.games.toLocaleString() })}
                </span>
              </>
            ) : (
              <strong aria-hidden>VS</strong>
            )}
          </div>
          <div className="flex min-w-0 items-center justify-end gap-2">
            <b className="truncate text-xs">{target.name}</b>
            <ChampionFace hero={target} size="size-10" />
          </div>
        </div>
        <p className="pb-2 text-center text-fine text-surface-400">
          {stat
            ? m.cn_draft_rate_label({ name: own.name })
            : counters.isFetching
              ? m.cn_draft_loading_hint()
              : m.cn_draft_missing()}
          {stat && stat.games < 100 && <> · {m.cn_draft_small()}</>}
          {counters.isError && (
            <Button size="xs" compact onClick={() => void counters.refetch()}>
              {m.cn_draft_retry_action()}
            </Button>
          )}
        </p>
      </section>
      {guide ? (
        <>
          <section className="grid grid-cols-[1fr_1.35fr_1fr] divide-x divide-surface-veil rounded-md bg-surface-800 py-2">
            <div className="flex flex-col items-center gap-1.5">
              <h3 className="text-fine text-surface-300">{m.cn_draft_spells()}</h3>
              <div className="flex gap-1">
                {guide.spells.map((spell) => (
                  <GuideImage key={spell.name} entry={spell} className="size-8 rounded-sm" />
                ))}
                {!guide.spells.length && "—"}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <h3 className="text-fine text-surface-300">{m.cn_draft_opening()}</h3>
              <div className="flex gap-1">
                {guide.opening.map((skill, i) => (
                  <span
                    key={i}
                    className="relative grid size-8 place-items-center rounded-sm bg-surface-700"
                  >
                    {skill.icon && <GuideImage entry={skill.icon} className="size-8 rounded-sm" />}
                    <b className="absolute right-0 bottom-0 rounded-sm bg-surface-950 px-0.5 text-fine leading-none text-surface-50">
                      {skill.key}
                    </b>
                  </span>
                ))}
                {!guide.opening.length && "—"}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <h3 className="text-fine text-surface-300">{m.cn_draft_first_item()}</h3>
              {firstItem ? <GuideImage entry={firstItem} className="size-8 rounded-sm" /> : "—"}
            </div>
          </section>
          <RuneCard guide={guide} />
          <ItemCard guide={guide} />
        </>
      ) : matchup.isError ? (
        <div role="status" className="space-y-2">
          <p>{m.cn_draft_unavailable_hint()}</p>
          <Button size="xs" onClick={() => void matchup.refetch()}>
            {m.cn_draft_retry_action()}
          </Button>
        </div>
      ) : (
        <p role="status">{m.cn_draft_loading_hint()}</p>
      )}
    </div>
  );
}
