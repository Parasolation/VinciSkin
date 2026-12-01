import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, guideUrl, lanes, type parseDraftGuide } from "../draftGuide";

const laneLabels = {
  top: m.cn_draft_top_label,
  jungle: m.cn_draft_jungle_label,
  mid: m.cn_draft_mid_label,
  adc: m.cn_draft_adc_label,
  support: m.cn_draft_support_label,
};

type Guide = ReturnType<typeof parseDraftGuide>;

function Matchups({ title, rows, name }: { title: string; rows: Guide["weak"]; name: string }) {
  return (
    <section>
      <h3 className="font-semibold text-surface-100">{title}</h3>
      {rows.length ? (
        <ul className="mt-1 divide-y divide-surface-veil">
          {rows.map((row) => (
            <li key={row.name} className="flex items-baseline gap-2 py-1">
              <span className="flex-1">{row.name}</span>
              <span className="text-meta text-surface-400">
                {row.games && m.cn_draft_games_label({ count: row.games })}
              </span>
              <span title={m.cn_draft_rate_label({ name })} className="font-medium tabular-nums">
                {row.rate}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.cn_draft_empty_hint()}</p>
      )}
    </section>
  );
}

function GuideDetails({
  guide,
  name,
  opponent,
}: {
  guide: Guide;
  name: string;
  opponent: boolean;
}) {
  const matchups = (
    <div className="space-y-2">
      <p className="border-t border-surface-veil pt-2 text-meta text-surface-400">
        {m.cn_draft_rate_label({ name })}
      </p>
      <Matchups title={m.cn_draft_weak_title({ name })} rows={guide.weak} name={name} />
      <Matchups title={m.cn_draft_strong_title({ name })} rows={guide.strong} name={name} />
    </div>
  );
  return (
    <div className="space-y-3">
      {opponent && matchups}
      <section>
        <h3 className="font-semibold text-surface-100">{m.cn_draft_runes_title()}</h3>
        <p className="text-accent-400">{guide.paths.join(" / ")}</p>
        <p>{guide.runes.join(" · ") || m.cn_draft_empty_hint()}</p>
        {guide.shards.length > 0 && (
          <p className="text-meta text-surface-300">
            {m.cn_draft_shards_label()} · {guide.shards.join(" / ")}
          </p>
        )}
      </section>
      <section>
        <h3 className="font-semibold text-surface-100">{m.cn_draft_build_title()}</h3>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {(
            [
              [m.cn_draft_starter_label(), guide.starter],
              [m.cn_draft_boots_label(), guide.boots],
              [m.cn_draft_core_label(), guide.core],
            ] as const
          ).map(([label, build]) => (
            <div key={label} className="contents">
              <dt className="text-surface-400">{label}</dt>
              <dd>{build.names.join(" → ") || m.cn_draft_empty_hint()}</dd>
            </div>
          ))}
        </dl>
        {guide.core.pickRate && (
          <p className="text-meta text-surface-400">
            {m.cn_draft_pick_label({ rate: guide.core.pickRate })}
          </p>
        )}
      </section>
      {!opponent && matchups}
    </div>
  );
}

/** Champion guides for the local pick and the five visible opponent slots. */
export function CnDraftGuide({
  own,
  heroes,
  enemies,
  rosterFailed,
  retryRoster,
}: {
  own: CnHero | null;
  heroes: CnHero[];
  enemies: number[];
  rosterFailed: boolean;
  retryRoster: () => void;
}) {
  const [enemyId, setEnemyId] = useState<number | null>(null);
  const [lane, setLane] = useState<DraftLane>("top");
  const picks = enemies.map((id) => heroes.find((hero) => hero.id === id));
  if (enemyId !== null && !enemies.includes(enemyId)) {
    setEnemyId(null);
  }
  const subject = picks.find((hero) => hero && hero.id === enemyId) ?? own ?? picks.find(Boolean);
  const slug = subject?.alias.toLowerCase() ?? "";
  const query = useQuery(cnQueries.draftGuide(slug, lane));

  return (
    <aside
      data-draft-guide
      className="flex min-h-0 min-w-0 flex-col border-s border-surface-veil bg-surface-900 text-row text-surface-200"
    >
      <div className="space-y-2 border-b border-surface-veil p-3">
        <div className="flex items-center justify-between gap-1">
          <h2 className="font-semibold">{m.cn_draft_enemies_label()}</h2>
          <Button
            size="xs"
            compact
            disabled={!own}
            aria-pressed={!!own && subject?.id === own.id}
            onClick={() => {
              setEnemyId(null);
              setLane("top");
            }}
          >
            {m.cn_draft_own_action()}
          </Button>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {picks.map((pick, i) => (
            <Button
              key={i}
              variant={pick && subject?.id === pick.id ? "duotone" : "outline"}
              className="h-auto min-w-0 flex-col gap-0.5 overflow-hidden px-0.5 py-1"
              disabled={!pick}
              aria-pressed={!!pick && subject?.id === pick.id}
              title={pick?.name ?? m.cn_draft_slot_label({ number: i + 1 })}
              onClick={() => {
                if (pick) {
                  setEnemyId(pick.id);
                  setLane("top");
                }
              }}
            >
              {pick?.portraitUrl ? (
                <img alt="" src={pick.portraitUrl} className="size-7 rounded-sm" />
              ) : (
                <span className="grid size-7 place-items-center" aria-hidden>
                  —
                </span>
              )}
              <span className="max-w-full truncate text-fine">
                {pick?.name ?? m.cn_draft_slot_label({ number: i + 1 })}
              </span>
            </Button>
          ))}
        </div>
      </div>
      <div key={slug + lane} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {!!subject && (
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h2 className="text-base font-semibold">{subject.name}</h2>
            <ExternalLink className="text-meta" href={guideUrl(slug, lane)}>
              {m.cn_draft_source_action()}
            </ExternalLink>
          </div>
        )}
        {subject && (
          <div className="flex flex-wrap gap-1" role="group" aria-label={m.cn_draft_lane_label()}>
            {lanes.map((position) => (
              <Button
                size="xs"
                compact
                key={position}
                variant={lane === position ? "duotone" : "ghost"}
                aria-pressed={lane === position}
                onClick={() => setLane(position)}
              >
                {laneLabels[position]()}
              </Button>
            ))}
          </div>
        )}
        {subject && (
          <p className="text-meta text-surface-400">
            {m.cn_draft_filter_label()}{" "}
            {query.data?.patch && m.cn_draft_patch_label({ patch: query.data.patch })}
          </p>
        )}
        {rosterFailed && !subject ? (
          <div role="status">
            <p>{m.cn_draft_roster_error_hint()}</p>
            <Button size="xs" onClick={retryRoster}>
              {m.cn_draft_retry_action()}
            </Button>
          </div>
        ) : !subject ? (
          <p role="status">{m.cn_draft_waiting_hint()}</p>
        ) : query.data ? (
          <GuideDetails guide={query.data} name={subject.name} opponent={subject !== own} />
        ) : query.isError ? (
          <div role="status">
            <p>{m.cn_draft_unavailable_hint()}</p>
            <Button size="xs" onClick={() => void query.refetch()}>
              {m.cn_draft_retry_action()}
            </Button>
          </div>
        ) : (
          <p role="status">{m.cn_draft_loading_hint()}</p>
        )}
      </div>
    </aside>
  );
}
