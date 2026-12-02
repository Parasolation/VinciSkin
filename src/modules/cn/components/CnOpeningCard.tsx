import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { Button } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import type { DraftLane, parseDraftGuide } from "../draftGuide";
import { GuideImage } from "./CnGuideCards";

function OpeningGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-1 text-fine leading-tight font-medium text-surface-300">{label}</h4>
      <div className="flex flex-wrap items-center gap-0.5">{children}</div>
    </div>
  );
}

function gearHint(name: string, build: ReturnType<typeof parseDraftGuide>["starter"]) {
  return [
    name,
    build.pickRate && m.cn_draft_pick_label({ rate: build.pickRate }),
    build.winRate && m.cn_draft_winrate_label() + " " + build.winRate,
    build.games && m.cn_draft_games_label({ count: build.games }),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The local champion's first purchases and pre-game choices for a lane matchup. */
export function CnOpeningCard({ guide }: { guide: ReturnType<typeof parseDraftGuide> }) {
  const boots = guide.boots.icons[0];
  return (
    <div className="rounded-lg border border-surface-veil/70 bg-surface-800/85 px-2.5 py-2 text-surface-100 shadow-xs @[510px]:grid @[510px]:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] @[510px]:gap-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-surface-veil pb-1.5 @[510px]:flex-col @[510px]:items-start @[510px]:justify-center @[510px]:border-e @[510px]:border-b-0 @[510px]:pe-2 @[510px]:pb-0">
        <h4 className="text-fine font-medium text-surface-300">{m.cn_draft_spell_pickrate()}</h4>
        <ul
          aria-label={m.cn_draft_spells()}
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          {guide.spells.map((pair, i) => (
            <li key={i} className="flex items-center gap-1">
              <span className="flex gap-px">
                {pair.icons.map((spell, j) => (
                  <GuideImage key={j} entry={spell} className="size-5 rounded-sm" />
                ))}
              </span>
              <span
                title={m.cn_draft_pickrate_label()}
                className="text-xs font-semibold tabular-nums"
              >
                {pair.pickRate ?? "—"}
              </span>
            </li>
          ))}
        </ul>
        {!guide.spells.length && <span className="text-xs">—</span>}
      </div>
      <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-1.5 pt-1.5 @[510px]:items-end @[510px]:pt-0">
        <OpeningGroup label={m.cn_draft_opening()}>
          {guide.opening.map((skill, i) => (
            <span
              key={i}
              className="relative grid size-6 place-items-center rounded-sm bg-surface-700"
            >
              {skill.icon && <GuideImage entry={skill.icon} className="size-6 rounded-sm" />}
              <b className="absolute right-0 bottom-0 rounded-sm bg-surface-950 px-0.5 text-fine leading-none text-surface-50">
                {skill.key}
              </b>
            </span>
          ))}
          {!guide.opening.length && "—"}
        </OpeningGroup>
        <OpeningGroup label={m.cn_draft_starter_label()}>
          {guide.starter.icons.map((item, i) => (
            <span key={i} className="relative">
              <GuideImage
                entry={item}
                hint={gearHint(item.name, guide.starter)}
                className="size-6 rounded-sm"
              />
              {item.count > 1 && (
                <b className="absolute right-0 bottom-0 rounded-sm bg-surface-950 px-0.5 text-fine leading-none text-surface-50">
                  ×{item.count}
                </b>
              )}
            </span>
          ))}
          {!guide.starter.icons.length && "—"}
        </OpeningGroup>
        <OpeningGroup label={m.cn_draft_boots_label()}>
          {boots && (
            <GuideImage
              entry={boots}
              hint={gearHint(boots.name, guide.boots)}
              className="size-6 rounded-sm"
            />
          )}
          {boots && (
            <span className="min-w-0 flex-1 text-xs max-[550px]:sr-only">{boots.name}</span>
          )}
          {!boots && "—"}
        </OpeningGroup>
      </div>
    </div>
  );
}

/** The shared draft footer stays on the local pick when scouting an enemy or the champion pool. */
export function CnOpeningFooter({
  own,
  target,
  lane,
  laneLabel,
}: {
  own: CnHero;
  target?: CnHero;
  lane: DraftLane;
  laneLabel: string;
}) {
  const guide = useQuery(
    cnQueries.draftGuide(own.alias.toLowerCase(), lane, target?.alias.toLowerCase()),
  );
  return (
    <section
      aria-label={m.cn_draft_quick_title()}
      className="@container max-h-[32vh] overflow-y-auto border-t border-surface-veil bg-surface-900 px-2 py-1.5 text-surface-200 [grid-area:setup]"
    >
      <header className="mb-1 flex flex-wrap items-center justify-between gap-1 px-1">
        <h3 className="text-xs font-semibold">{m.cn_draft_quick_title()}</h3>
        <span className="text-fine text-surface-400">
          {laneLabel} · {target ? m.cn_draft_against({ name: target.name }) : own.name}
        </span>
      </header>
      {guide.data && <CnOpeningCard guide={guide.data} />}
      {guide.isPending && (
        <p role="status" className="p-1 text-xs text-surface-400">
          {m.cn_draft_loading_hint()}
        </p>
      )}
      {guide.isError && !guide.data && (
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
          {m.cn_draft_unavailable_hint()}
          <Button size="xs" compact onClick={() => void guide.refetch()}>
            {m.cn_draft_retry_action()}
          </Button>
        </div>
      )}
    </section>
  );
}
