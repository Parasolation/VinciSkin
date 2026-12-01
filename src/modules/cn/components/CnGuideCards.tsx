import { CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { m } from "@/i18n";

import type { GuideIcon, parseDraftGuide } from "../draftGuide";

type Guide = ReturnType<typeof parseDraftGuide>;

export function GuideImage({
  entry,
  className,
  hint = entry.name,
}: {
  entry: GuideIcon;
  className: string;
  hint?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return entry.src && entry.src !== failed ? (
    <img
      className={className}
      src={entry.src}
      alt={entry.name}
      title={hint}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(entry.src)}
    />
  ) : (
    <span
      title={hint}
      className={`inline-grid place-items-center overflow-hidden bg-surface-700 text-center text-fine ${className}`}
    >
      {entry.name}
    </span>
  );
}

type RunePage = Guide["runePages"][number];
type Rune = RunePage["primary"][number][number];

function RuneRow({
  row,
  onInspect,
  shards = false,
}: {
  row: Rune[];
  onInspect: (rune: Rune) => void;
  shards?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center justify-evenly gap-1">
      {row.map((rune, index) => (
        <button
          type="button"
          key={index}
          aria-label={rune.selected ? m.cn_draft_selected_hint({ name: rune.name }) : rune.name}
          onMouseEnter={() => onInspect(rune)}
          onFocus={() => onInspect(rune)}
          onClick={() => onInspect(rune)}
          className={`min-w-0 rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent-400 ${shards ? "w-[clamp(20px,5.2cqw,26px)]" : "w-[clamp(30px,8.5cqw,40px)]"}`}
        >
          <GuideImage
            entry={rune}
            hint={[
              rune.name,
              rune.pickRate && m.cn_draft_pick_label({ rate: rune.pickRate }),
              rune.winRate && m.cn_draft_winrate_label() + " " + rune.winRate,
              rune.games && m.cn_draft_games_label({ count: rune.games }),
            ]
              .filter(Boolean)
              .join(" · ")}
            className={`aspect-square w-full rounded-full object-cover ${rune.selected ? "bg-surface-950 ring-2 ring-accent-400" : "bg-surface-950 opacity-55 grayscale hover:opacity-90"}`}
          />
        </button>
      ))}
    </div>
  );
}

function RuneTree({
  rows,
  label,
  path,
  onInspect,
}: {
  rows: Rune[][];
  label: string;
  path?: GuideIcon;
  onInspect: (rune: Rune) => void;
}) {
  return (
    <div className="min-w-0">
      <h4 className="mb-3 flex items-center gap-1.5 text-xs text-surface-400">
        {path && <GuideImage entry={path} className="size-5 object-contain" />}
        {path && <b className="text-sm text-surface-100">{path.name}</b>}
        {label}
      </h4>
      <div className="grid gap-3 rounded-md bg-surface-900 px-1.5 py-3">
        {rows.map((row, index) => (
          <RuneRow key={index} row={row} onInspect={onInspect} />
        ))}
      </div>
    </div>
  );
}

function RuneRates({ pickRate, winRate }: { pickRate?: string; winRate?: string }) {
  return (
    <div className="flex shrink-0 gap-3 text-right text-fine leading-tight text-surface-400">
      {[
        [m.cn_draft_pickrate_label(), pickRate],
        [m.cn_draft_winrate_label(), winRate],
      ].map(
        ([label, rate]) =>
          rate && (
            <div key={label}>
              <strong className="block text-sm text-surface-100 tabular-nums">{rate}</strong>
              {label}
            </div>
          ),
      )}
    </div>
  );
}

/** Recommended rune page and individual rune statistics from the same guide. */
export function RuneCard({ guide }: { guide: Guide }) {
  const [choice, setChoice] = useState<{ guide: Guide; index: number } | null>(null);
  const index = choice?.guide === guide ? choice.index : 0;
  const page = guide.runePages[index] ?? guide.runePages[0];
  return (
    <section className="@container overflow-hidden rounded-md bg-surface-800">
      {guide.runePages.length > 1 && (
        <div
          role="group"
          aria-label={m.cn_draft_runes_title()}
          title={m.cn_draft_pickrate_label()}
          className="flex flex-wrap gap-1.5 border-b border-surface-veil p-2"
        >
          {guide.runePages.map((entry, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={i === index}
              onClick={() => setChoice({ guide, index: i })}
              className={planButton}
            >
              {entry.keystone && (
                <GuideImage entry={entry.keystone} className="size-6 rounded-full" />
              )}
              {entry.keystone?.name}{" "}
              <span className="font-medium tabular-nums">{entry.runePickRate}</span>
            </button>
          ))}
        </div>
      )}
      {page && <RunePageContents guide={page} />}
    </section>
  );
}

const planButton =
  "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-surface-veil bg-surface-900 px-2 py-1 text-xs text-surface-300 hover:border-accent-400 focus-visible:outline-accent-400 aria-pressed:border-accent-400 aria-pressed:bg-accent-500/10 aria-pressed:text-surface-100";

function RunePageContents({ guide }: { guide: RunePage }) {
  const [inspection, setInspection] = useState<{ guide: RunePage; rune: Rune } | null>(null);
  const rune =
    inspection?.guide === guide
      ? inspection.rune
      : guide.primary[0]?.find((option) => option.selected);
  const shards = guide.shards.flatMap((row) => row.filter((option) => option.selected));
  const inspect = (option: Rune) => setInspection({ guide, rune: option });

  return (
    <section className="@container overflow-hidden rounded-md bg-surface-800">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-veil px-3 py-2.5">
        <div className="flex items-center gap-2">
          {guide.keystone && (
            <GuideImage entry={guide.keystone} className="size-10 rounded-full bg-surface-950" />
          )}
          <div>
            <h3 className="font-semibold text-surface-100">
              {guide.keystone?.name ?? m.cn_draft_runes_title()}
            </h3>
            <p className="text-fine text-surface-400">
              {m.cn_draft_runes_title()}
              {guide.runeGames && <> · {m.cn_draft_games_label({ count: guide.runeGames })}</>}
            </p>
          </div>
        </div>
        {shards.length > 0 && (
          <div
            role="group"
            aria-label={m.cn_draft_shards_label()}
            className="flex flex-col items-center gap-1"
          >
            <RuneRow row={shards} onInspect={inspect} shards />
            <span className="text-fine leading-none text-surface-400">
              {m.cn_draft_shards_label()}
            </span>
          </div>
        )}
        <RuneRates pickRate={guide.runePickRate} winRate={guide.runeWinRate} />
      </header>
      {guide.primary.length > 0 && (
        <>
          <div className="grid gap-4 px-3 py-3 @[330px]:grid-cols-[1.15fr_1fr]">
            <RuneTree
              rows={guide.primary}
              label={m.cn_draft_primary_label()}
              path={guide.paths[0]}
              onInspect={inspect}
            />
            {guide.secondary.length > 0 && (
              <RuneTree
                rows={guide.secondary}
                label={m.cn_draft_secondary_label()}
                path={guide.paths[1]}
                onInspect={inspect}
              />
            )}
          </div>
          <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-t border-surface-veil bg-surface-900 px-3 py-2">
            {rune && (
              <>
                <div className="flex items-center gap-2">
                  <GuideImage entry={rune} className="size-7 rounded-full" />
                  <div>
                    <strong className="block text-xs text-surface-100">{rune.name}</strong>
                    <span className="text-fine text-surface-400">
                      {rune.games && <>{m.cn_draft_games_label({ count: rune.games })} · </>}
                      {m.cn_draft_rune_inspect()}
                    </span>
                  </div>
                </div>
                <RuneRates pickRate={rune.pickRate} winRate={rune.winRate} />
              </>
            )}
          </div>
        </>
      )}
      {guide.primary.length === 0 && <p className="p-2">{m.cn_draft_empty_hint()}</p>}
    </section>
  );
}

/** The core purchase order, with starting items and boots available in the breakdown. */
export function ItemCard({ guide, general = false }: { guide: Guide; general?: boolean }) {
  const [choice, setChoice] = useState<{ guide: Guide; index: number } | null>(null);
  const index = choice?.guide === guide ? choice.index : 0;
  const build = guide.builds[index] ?? guide.core;
  const title = general ? m.cn_draft_general_items() : m.cn_draft_build_title();
  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-md border border-surface-veil bg-surface-800"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <h3 className="text-sm font-semibold text-surface-100">{title}</h3>
        <div className="flex flex-wrap gap-2 text-fine text-surface-400 tabular-nums">
          {build.games && <span>{m.cn_draft_games_label({ count: build.games })}</span>}
          {build.pickRate && (
            <span>
              {m.cn_draft_pickrate_label()} {build.pickRate}
            </span>
          )}
          {build.winRate && (
            <span>
              {m.cn_draft_winrate_label()} <b className="text-surface-200">{build.winRate}</b>
            </span>
          )}
        </div>
      </header>
      {guide.builds.length > 1 && (
        <div
          role="group"
          aria-label={m.cn_draft_pickrate_label()}
          className="flex flex-wrap gap-1 px-3 pt-2"
        >
          {guide.builds.map((entry, i) => (
            <button
              type="button"
              key={i}
              aria-label={m.cn_draft_build_option({ number: i + 1, rate: entry.pickRate ?? "—" })}
              aria-pressed={i === index}
              onClick={() => setChoice({ guide, index: i })}
              className={planButton}
            >
              <span className="text-fine">#{i + 1}</span>
              <b className="tabular-nums">{entry.pickRate ?? "—"}</b>
            </button>
          ))}
        </div>
      )}
      {build.icons.length > 0 && (
        <ol className="flex flex-wrap items-start justify-evenly gap-y-2 px-2 py-2.5">
          {build.icons.map((item, index) => (
            <li key={index} className="relative flex min-w-16 flex-1 justify-center">
              {index > 0 && (
                <CaretRightIcon
                  aria-hidden
                  className="absolute top-3 left-0 size-3 -translate-x-1/2 text-surface-400"
                />
              )}
              <div className="flex min-w-0 flex-col items-center gap-1 px-1">
                <GuideImage
                  entry={item}
                  className="size-9 rounded-md object-contain ring-1 ring-surface-veil"
                />
                <span className="text-center text-xs leading-tight text-surface-200">
                  {item.name}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {!build.icons.length && (
        <p className="px-3 py-2 text-xs text-surface-400">{m.cn_draft_empty_hint()}</p>
      )}
      <details className="border-t border-surface-veil">
        <summary className="cursor-pointer px-3 py-1 text-xs text-surface-300 hover:text-surface-100">
          {m.cn_draft_starter_label()} · {m.cn_draft_boots_label()}
        </summary>
        {(
          [
            [m.cn_draft_starter_label(), guide.starter],
            [m.cn_draft_boots_label(), guide.boots],
          ] as const
        ).map(([label, group]) => (
          <div key={label} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
            <span className="text-xs text-surface-400">{label}</span>
            {group.icons.map((item, i) => (
              <span key={i} className="relative">
                <GuideImage entry={item} className="size-7 rounded-sm" />
                {item.count > 1 && (
                  <b className="absolute right-0 bottom-0 rounded-sm bg-surface-950 px-0.5 text-fine leading-none">
                    ×{item.count}
                  </b>
                )}
              </span>
            ))}
            {!group.icons.length && <span className="text-fine">{m.cn_draft_empty_hint()}</span>}
            <span className="ml-auto text-fine text-surface-400">
              {group.pickRate && m.cn_draft_pick_label({ rate: group.pickRate })}
            </span>
            {group.winRate && (
              <span className="text-fine text-surface-300">
                {m.cn_draft_winrate_label()} {group.winRate}
              </span>
            )}
          </div>
        ))}
      </details>
    </section>
  );
}

function Matchups({ guide, name }: { guide: Guide; name: string }) {
  const groups = [
    [m.cn_draft_weak_title({ name }), guide.weak, "text-danger-text"],
    [m.cn_draft_strong_title({ name }), guide.strong, "text-accent-400"],
  ] as const;
  return (
    <section className="overflow-hidden rounded-md bg-surface-800">
      {groups.map(([label, rows, color]) => (
        <div key={label}>
          <header className="flex flex-wrap items-center justify-between gap-1 bg-surface-700 px-3 py-1.5">
            <h3 className="text-xs font-semibold">{label}</h3>
            <span className="text-fine text-surface-400">{m.cn_draft_rate_label({ name })}</span>
          </header>
          {rows.length ? (
            <ul className="grid grid-cols-5 gap-1 p-2">
              {rows.map((row) => (
                <li key={row.name} className="flex min-w-0 flex-col items-center gap-1 text-center">
                  <GuideImage entry={row} className="size-9 rounded-full object-cover" />
                  <span title={row.name} className="max-w-full truncate text-fine">
                    {row.name}
                  </span>
                  <strong className={`text-xs tabular-nums ${color}`}>{row.rate}</strong>
                  {row.games && (
                    <span className="border-t border-surface-veil pt-0.5 text-fine text-surface-400 tabular-nums">
                      {m.cn_draft_games_label({ count: row.games })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-2 text-xs">{m.cn_draft_empty_hint()}</p>
          )}
        </div>
      ))}
    </section>
  );
}

/** The rune matrix, build order and opponents for the inspected champion. */
export function CnGuideCards({
  guide,
  name,
  opponent,
}: {
  guide: Guide;
  name: string;
  opponent: boolean;
}) {
  const matchups = <Matchups guide={guide} name={name} />;
  return (
    <div className="@container space-y-2">
      <ItemCard guide={guide} />
      {opponent && matchups}
      <RuneCard guide={guide} />
      {!opponent && matchups}
    </div>
  );
}
