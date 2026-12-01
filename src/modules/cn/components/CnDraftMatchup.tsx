import { useQuery } from "@tanstack/react-query";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, guideUrl } from "../draftGuide";
import { ChampionFace } from "./CnDraftPool";
import { ItemCard, RuneCard } from "./CnGuideCards";
import { CnOpeningCard } from "./CnOpeningCard";

/** The local champion's filtered OP.GG build against the selected lane opponent. */
export function CnDraftMatchup({
  own,
  target,
  lane,
  showOpening,
}: {
  own: CnHero | null;
  target: CnHero | undefined;
  lane: DraftLane;
  showOpening: boolean;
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
          {showOpening && <CnOpeningCard guide={guide} />}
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
