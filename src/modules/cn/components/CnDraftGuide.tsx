import { BookOpenIcon, UsersThreeIcon, SwordIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocalStorage, useMediaQuery } from "usehooks-ts";

import { Button } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { type DraftLane, lanes } from "../draftGuide";
import { CnDraftMatchup } from "./CnDraftMatchup";
import { CnDraftPool } from "./CnDraftPool";
import { CnGuideCards } from "./CnGuideCards";
import { CnOpeningCard, CnOpeningFooter } from "./CnOpeningCard";

const tabs = [
  { id: "guide", icon: BookOpenIcon, label: m.cn_draft_tab_guide },
  { id: "pool", icon: UsersThreeIcon, label: m.cn_draft_tab_pool },
  { id: "pair", icon: SwordIcon, label: m.cn_draft_tab_pair },
] as const;
type Tab = (typeof tabs)[number]["id"];
function readPool(raw: string): number[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is number => Number.isInteger(id) && id > 0))]
      : [];
  } catch {
    return [];
  }
}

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
  hasSkinColumn = false,
  desktop = false,
}: {
  own: CnHero | null;
  heroes: CnHero[];
  enemies: number[];
  rosterFailed: boolean;
  retryRoster: () => void;
  hasSkinColumn?: boolean;
  desktop?: boolean;
}) {
  const [enemyId, setEnemyId] = useState<number | null>(null);
  const [lane, setLane] = useState<DraftLane>("top");
  const [manualTab, setTab] = useState<Tab | null>(null);
  const [viewEnemy, setViewEnemy] = useState(false);
  const [pool, setPool] = useLocalStorage<number[]>("vinciskin-draft-pool-v1", [], {
    deserializer: readPool,
  });
  const wide = useMediaQuery("(min-width: 550px)");
  const dockOpening = hasSkinColumn && wide && !!own;
  const ownId = own?.id ?? null;
  const [previousOwn, setPreviousOwn] = useState(ownId);
  if (previousOwn !== ownId) {
    setPreviousOwn(ownId);
    setTab(null);
    setViewEnemy(false);
  }
  const picks = enemies.map((id) => heroes.find((hero) => hero.id === id));
  if (enemyId !== null && !enemies.includes(enemyId)) {
    setEnemyId(null);
  }
  const revealed = picks.filter((pick): pick is CnHero => !!pick);
  const target =
    revealed.find((h) => h.id === enemyId) ?? (revealed.length === 1 ? revealed[0] : undefined);
  const tab =
    manualTab ??
    (own && (desktop ? revealed.length === 1 : revealed.length > 0)
      ? "pair"
      : !own && pool.length
        ? "pool"
        : "guide");
  const subject = (viewEnemy && target) || own || target || revealed[0];
  const slug = subject?.alias.toLowerCase() ?? "";
  const query = useQuery(cnQueries.draftGuide(tab === "guide" ? slug : "", lane));
  function togglePool(id: number) {
    setPool((held) => (held.includes(id) ? held.filter((entry) => entry !== id) : [...held, id]));
  }

  return (
    <>
      <aside
        data-draft-guide
        data-desktop={desktop}
        className={`group/guide flex min-h-0 min-w-0 flex-1 flex-col bg-surface-900 text-row text-surface-200 data-[desktop=true]:overflow-hidden data-[desktop=true]:rounded-xl data-[desktop=true]:border data-[desktop=true]:border-surface-veil ${dockOpening ? "[grid-area:guide]" : ""}`}
      >
        <div
          className={
            desktop
              ? "flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-b border-surface-veil bg-surface-800"
              : "contents"
          }
        >
          <div className="flex shrink-0 items-center gap-1.5 border-b border-surface-veil px-2 py-1 group-data-[desktop=true]/guide:order-2 group-data-[desktop=true]/guide:gap-3 group-data-[desktop=true]/guide:border-0 group-data-[desktop=true]/guide:px-4 group-data-[desktop=true]/guide:py-2">
            <h2 className="text-xs font-semibold text-surface-200">{m.cn_draft_enemies_label()}</h2>
            <div className="grid min-w-0 flex-1 grid-cols-5 gap-1 group-data-[desktop=true]/guide:w-48">
              {picks.map((pick, i) => (
                <Button
                  key={i}
                  variant={
                    pick && (tab === "guide" ? subject : target)?.id === pick.id
                      ? "duotone"
                      : "outline"
                  }
                  className="h-auto min-w-0 gap-1 overflow-hidden px-1 py-0.5"
                  disabled={!pick}
                  aria-pressed={!!pick && (tab === "guide" ? subject : target)?.id === pick.id}
                  title={pick?.name ?? m.cn_draft_slot_label({ number: i + 1 })}
                  onClick={() => {
                    if (pick) {
                      setEnemyId(pick.id);
                      setViewEnemy(true);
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
              aria-pressed={tab === "guide" && !!own && subject?.id === own.id}
              onClick={() => {
                setTab("guide");
                setViewEnemy(false);
              }}
            >
              {m.cn_draft_own_action()}
            </Button>
          </div>
          <nav className="grid shrink-0 grid-cols-3 gap-1 border-b border-surface-veil bg-surface-800 px-1 py-0.5 group-data-[desktop=true]/guide:flex group-data-[desktop=true]/guide:gap-2 group-data-[desktop=true]/guide:border-0 group-data-[desktop=true]/guide:px-3 group-data-[desktop=true]/guide:py-1.5">
            {tabs.map(({ id, icon: TabIcon, label }) => (
              <Button
                key={id}
                compact
                size="xs"
                variant={tab === id ? "duotone" : "ghost"}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
              >
                <TabIcon className="size-4" weight={tab === id ? "fill" : "regular"} />
                {label()}
              </Button>
            ))}
          </nav>
        </div>
        <div
          key={tab + lane + (tab === "guide" ? slug : "")}
          className={`@container min-h-0 flex-1 overflow-y-auto px-2 pt-1.5 pb-1 group-data-[desktop=true]/guide:p-3 ${tab === "pair" ? "flex flex-col gap-1 [&>*]:shrink-0" : "space-y-1"}`}
        >
          {tab === "guide" && !!subject && (
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <h2 className="text-base font-semibold">{subject.name}</h2>
            </div>
          )}
          {(subject || tab !== "guide") && (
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
          {tab === "guide" && subject && (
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
          ) : tab === "pool" ? (
            <CnDraftPool
              heroes={heroes}
              ids={pool}
              onToggle={togglePool}
              target={target}
              enemies={enemies}
              lane={lane}
            />
          ) : tab === "pair" ? (
            <CnDraftMatchup
              own={own}
              target={target}
              lane={lane}
              showOpening={!dockOpening}
              desktop={desktop}
            />
          ) : !subject ? (
            <p role="status">{m.cn_draft_waiting_hint()}</p>
          ) : query.data ? (
            <CnGuideCards
              desktop={desktop}
              guide={query.data}
              name={subject.name}
              opponent={subject !== own}
              opening={(!dockOpening || subject !== own) && <CnOpeningCard guide={query.data} />}
            />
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
      {dockOpening && (
        <CnOpeningFooter own={own} target={target} lane={lane} laneLabel={laneLabels[lane]()} />
      )}
    </>
  );
}
