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
      <h4 className="mb-1.5 text-xs text-surface-400">{label}</h4>
      <div className="flex flex-wrap items-center gap-1">{children}</div>
    </div>
  );
}

/** The local champion's first purchases and pre-game choices for a lane matchup. */
export function CnOpeningCard({ guide }: { guide: ReturnType<typeof parseDraftGuide> }) {
  const boots = guide.boots.icons[0];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.13fr)] gap-x-2 gap-y-3 rounded-md bg-surface-800 p-3 text-surface-100">
      <OpeningGroup label={m.cn_draft_spells()}>
        {guide.spells.map((spell) => (
          <GuideImage key={spell.name} entry={spell} className="size-8 rounded-sm" />
        ))}
        {!guide.spells.length && "—"}
      </OpeningGroup>
      <OpeningGroup label={m.cn_draft_opening()}>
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
      </OpeningGroup>
      <OpeningGroup label={m.cn_draft_starter_label()}>
        {guide.starter.icons.map((item, i) => (
          <span key={i} className="relative">
            <GuideImage entry={item} className="size-8 rounded-sm" />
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
        {boots && <GuideImage entry={boots} className="size-8 rounded-sm" />}
        {boots && <span className="min-w-0 flex-1 text-xs">{boots.name}</span>}
        {!boots && "—"}
      </OpeningGroup>
    </div>
  );
}

/** The skin-column footer stays on the local pick when scouting an enemy or the champion pool. */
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
      className="col-start-1 row-start-2 max-h-[32vh] overflow-y-auto border-t border-surface-veil bg-surface-900 p-2 text-surface-200"
    >
      <header className="mb-2 flex flex-wrap items-center justify-between gap-1 px-1">
        <h3 className="text-sm font-semibold">{m.cn_draft_quick_title()}</h3>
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
