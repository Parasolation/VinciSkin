import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, guideUrl, lanes } from "../draftGuide";
import { CnGuideCards } from "./CnGuideCards";

const laneLabels = {
  top: m.cn_draft_top_label,
  jungle: m.cn_draft_jungle_label,
  mid: m.cn_draft_mid_label,
  adc: m.cn_draft_adc_label,
  support: m.cn_draft_support_label,
};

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
      <div className="flex shrink-0 items-center gap-2 border-b border-surface-veil p-2">
        <h2 className="text-xs font-semibold text-surface-200">{m.cn_draft_enemies_label()}</h2>
        <div className="grid min-w-0 flex-1 grid-cols-5 gap-1">
          {picks.map((pick, i) => (
            <Button
              key={i}
              variant={pick && subject?.id === pick.id ? "duotone" : "outline"}
              className="h-auto min-w-0 gap-1 overflow-hidden px-1 py-1"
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
                <img alt="" src={pick.portraitUrl} className="size-8 rounded-sm" />
              ) : (
                <span className="grid size-7 place-items-center" aria-hidden>
                  —
                </span>
              )}
              <span className="sr-only">
                {pick?.name ?? m.cn_draft_slot_label({ number: i + 1 })}
              </span>
            </Button>
          ))}
        </div>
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
      <div key={slug + lane} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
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
          <CnGuideCards guide={query.data} name={subject.name} opponent={subject !== own} />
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
