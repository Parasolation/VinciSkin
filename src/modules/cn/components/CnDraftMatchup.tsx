import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import type { DraftLane } from "../draftGuide";
import { ChampionFace } from "./CnDraftPool";
import { ItemCard, Matchups, RuneCard } from "./CnGuideCards";
import { CnOpeningCard } from "./CnOpeningCard";

function GeneralItems({
  slug,
  lane,
  showOpening = false,
}: {
  slug: string;
  lane: DraftLane;
  showOpening?: boolean;
}) {
  const query = useQuery(cnQueries.draftGuide(slug, lane));
  if (query.data)
    return (
      <>
        <ItemCard guide={query.data} general />
        {showOpening && <CnOpeningCard guide={query.data} />}
      </>
    );
  if (query.isError)
    return (
      <div role="status" className="flex flex-wrap items-center gap-2 text-xs">
        {m.cn_draft_unavailable_hint()}
        <Button size="xs" onClick={() => void query.refetch()}>
          {m.cn_draft_retry_action()}
        </Button>
      </div>
    );
  return (
    <p role="status" className="text-xs text-surface-400">
      {m.cn_draft_loading_hint()}
    </p>
  );
}

/** The local champion's filtered OP.GG build against the selected lane opponent. */
export function CnDraftMatchup({
  own,
  target,
  lane,
  showOpening,
  desktop = false,
}: {
  own: CnHero | null;
  target: CnHero | undefined;
  lane: DraftLane;
  showOpening: boolean;
  desktop?: boolean;
}) {
  const slug = own?.alias.toLowerCase() ?? "";
  const opponent = target?.alias.toLowerCase();
  const matchup = useQuery(cnQueries.draftGuide(opponent ? slug : "", lane, opponent));
  const counters = useQuery(cnQueries.counterTable(slug ? (opponent ?? "") : "", lane));
  const overview = useQuery(cnQueries.draftGuide(desktop && target ? slug : "", lane));
  if (!own)
    return (
      <p className="rounded-md bg-surface-800 p-3 text-xs text-surface-300">
        {m.cn_draft_own_hint()}
      </p>
    );
  if (!target)
    return (
      <div className="space-y-2">
        <p className="text-xs text-surface-400">{m.cn_draft_target_hint()}</p>
        <GeneralItems slug={slug} lane={lane} showOpening={showOpening} />
      </div>
    );

  const stat = counters.data?.rows[slug];
  const guide = matchup.data;
  return (
    <div
      className={
        desktop
          ? "grid gap-2 @[750px]:grid-cols-2"
          : "@container flex grow flex-col gap-1 [&>*]:shrink-0"
      }
    >
      <section
        className={`flex grow flex-col overflow-hidden rounded-md border border-surface-veil bg-surface-800 ${desktop ? "@[750px]:col-span-2" : ""}`}
      >
        <div className="flex items-center justify-between gap-2 bg-surface-700 px-2 py-1 text-fine text-surface-300">
          <span>
            {m.cn_draft_filter_label()} {guide?.patch ?? counters.data?.patch}
          </span>
        </div>
        <div className="grid grow grid-cols-[1fr_auto_1fr] items-center gap-1.5 px-2 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <ChampionFace hero={own} size="size-8" />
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
                  {m.cn_draft_rate_label({ name: own.name })} ·{" "}
                  {m.cn_draft_games_label({ count: stat.games.toLocaleString() })}
                  {stat.games < 100 && <> · {m.cn_draft_small()}</>}
                </span>
              </>
            ) : (
              <strong aria-hidden>VS</strong>
            )}
          </div>
          <div className="flex min-w-0 items-center justify-end gap-2">
            <b className="truncate text-xs">{target.name}</b>
            <ChampionFace hero={target} size="size-8" />
          </div>
        </div>
        {!stat && (
          <p className="pb-2 text-center text-fine text-surface-400">
            {counters.isFetching ? m.cn_draft_loading_hint() : m.cn_draft_missing()}
            {counters.isError && (
              <Button size="xs" compact onClick={() => void counters.refetch()}>
                {m.cn_draft_retry_action()}
              </Button>
            )}
          </p>
        )}
      </section>
      {guide ? (
        <>
          <div className={desktop ? "@container flex flex-col gap-2" : "contents"}>
            {guide.core.icons.length > 0 ? (
              <ItemCard guide={guide} />
            ) : (
              <GeneralItems slug={slug} lane={lane} />
            )}
            {showOpening && <CnOpeningCard guide={guide} />}
          </div>
          <RuneCard guide={guide} />
          {desktop && overview.data && <Matchups guide={overview.data} name={own.name} desktop />}
        </>
      ) : matchup.isError ? (
        <div className="space-y-2">
          <GeneralItems slug={slug} lane={lane} showOpening />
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
