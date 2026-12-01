import { DiamondIcon, SwordIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button, ComboboxField } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { useCnHeroes } from "../api";
import { cnQueries } from "../api/queries";
import { isMayhemQueue } from "../mayhemGuide";
import { CnDraftGuide } from "./CnDraftGuide";
import { CnMayhemGuide } from "./CnMayhemGuide";

type Mode = "ranked" | "mayhem";
const hiddenEnemies = [0, 0, 0, 0, 0];

/** The main window can open after champ select has already closed. */
export function CnClientGuide() {
  const status = useQuery(cnQueries.overlayStatus());
  const roster = useCnHeroes();
  const draft = status.data?.guideDraft;
  const championId = draft?.championId ?? status.data?.currentChampion ?? 0;
  const queue = draft?.queueId ?? status.data?.queueId;
  const mode = isMayhemQueue(queue) ? "mayhem" : "ranked";

  return (
    <ClientGuidePage
      key={mode + championId}
      detectedMode={mode}
      championId={championId}
      heroes={roster.data?.heroes ?? []}
      enemies={draft?.enemies ?? status.data?.enemies ?? hiddenEnemies}
      rosterFailed={roster.isError}
      retryRoster={() => void roster.refetch()}
    />
  );
}

function ClientGuidePage({
  detectedMode,
  championId,
  heroes,
  enemies,
  rosterFailed,
  retryRoster,
}: {
  detectedMode: Mode;
  championId: number;
  heroes: CnHero[];
  enemies: number[];
  rosterFailed: boolean;
  retryRoster: () => void;
}) {
  const [mode, setMode] = useState(detectedMode);
  const [heroId, setHeroId] = useState(championId);
  const own = heroes.find((hero) => hero.id === heroId) ?? null;
  const manual = mode !== detectedMode || heroId !== championId;
  const [reset, setReset] = useState(0);

  return (
    <div
      data-client-guide
      className="mx-auto flex h-full min-h-0 w-full max-w-[1560px] flex-col gap-3 px-4 py-3 text-surface-100"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-surface-veil bg-surface-900 p-1">
          {(
            [
              ["ranked", m.cn_client_ranked(), SwordIcon],
              ["mayhem", m.cn_mayhem_title(), DiamondIcon],
            ] as const
          ).map(([id, label, Icon]) => (
            <Button
              key={id}
              size="sm"
              compact
              variant={mode === id ? "duotone" : "ghost"}
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
            >
              <Icon weight={mode === id ? "fill" : "regular"} className="size-4" />
              {label}
            </Button>
          ))}
        </div>
        {mode === "ranked" && (
          <ComboboxField
            className="ml-auto w-52"
            placeholder={m.cn_hero_search_placeholder()}
            value={heroId ? String(heroId) : ""}
            options={heroes.map((h) => ({ value: String(h.id), label: h.name + " · " + h.alias }))}
            onValueChange={(id) => setHeroId(Number(id) || championId)}
          />
        )}
        {manual && championId > 0 && (
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setMode(detectedMode);
              setHeroId(championId);
              setReset((n) => n + 1);
            }}
          >
            {m.cn_client_follow()}
          </Button>
        )}
      </header>
      {mode === "ranked" && (
        <CnDraftGuide
          desktop
          own={own}
          enemies={detectedMode === "ranked" ? enemies : hiddenEnemies}
          heroes={heroes}
          rosterFailed={rosterFailed}
          retryRoster={retryRoster}
        />
      )}
      {mode === "mayhem" && (
        <CnMayhemGuide
          key={reset}
          desktop
          own={heroes.find((h) => h.id === championId) ?? null}
          heroes={heroes}
          buildHost={null}
        />
      )}
    </div>
  );
}
