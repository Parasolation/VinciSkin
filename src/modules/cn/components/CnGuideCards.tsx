import { CaretRightIcon, ImageIcon } from "@phosphor-icons/react";
import { type ReactNode, useId, useState } from "react";

import { TooltipPrimitives as Tooltip } from "@/components/Tooltip";
import { m } from "@/i18n";

import type { GuideIcon, parseDraftGuide } from "../draftGuide";

type Guide = ReturnType<typeof parseDraftGuide>;

export function GuideImage({
  entry,
  className,
  hint = entry.name,
  iconOnly = false,
}: {
  entry: GuideIcon;
  className: string;
  hint?: string;
  iconOnly?: boolean;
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
      role={iconOnly ? "img" : undefined}
      aria-label={iconOnly ? entry.name : undefined}
      title={hint}
      className={`inline-grid place-items-center overflow-hidden bg-surface-700 text-center text-fine ${className}`}
    >
      {iconOnly ? <ImageIcon aria-hidden className="size-4 text-surface-400" /> : entry.name}
    </span>
  );
}

type RunePage = Guide["runePages"][number];
type Rune = RunePage["primary"][number][number];

function RuneButton({ rune, shard }: { rune: Rune; shard: boolean }) {
  const [inspected, setInspected] = useState<Rune | null>(null);
  const open = inspected === rune;
  const detailId = useId();

  return (
    <Tooltip.Root
      open={open}
      onOpenChange={(next, event) => {
        if (event.reason !== "trigger-press") {
          setInspected(next ? rune : null);
        }
      }}
    >
      <Tooltip.Trigger
        type="button"
        delay={150}
        aria-describedby={open ? detailId : undefined}
        aria-label={rune.selected ? m.cn_draft_selected_hint({ name: rune.name }) : rune.name}
        onClick={() => setInspected(rune)}
        className={`min-w-0 rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent-400 ${shard ? "w-[clamp(20px,5.2cqw,26px)]" : "w-[clamp(30px,8.5cqw,40px)]"}`}
      >
        <GuideImage
          entry={rune}
          hint=""
          className={`aspect-square w-full rounded-full object-cover ${rune.selected ? "bg-surface-950 ring-2 ring-accent-400" : "bg-surface-950 opacity-55 grayscale hover:opacity-90"}`}
        />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={5}>
          <Tooltip.Popup role="tooltip" id={detailId} className="text-xs">
            <strong>{rune.name}</strong>
            {rune.games && (
              <span className="ml-2 text-fine text-surface-400">
                {m.cn_draft_games_label({ count: rune.games })}
              </span>
            )}
            {(rune.pickRate || rune.winRate) && (
              <RuneRates pickRate={rune.pickRate} winRate={rune.winRate} />
            )}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function RuneRow({ row, shards = false }: { row: Rune[]; shards?: boolean }) {
  return (
    <div className="flex min-w-0 items-center justify-evenly gap-1">
      {row.map((rune, index) => (
        <RuneButton key={index} rune={rune} shard={shards} />
      ))}
    </div>
  );
}

function RuneTree({
  rows,
  label,
  path,
  shards,
}: {
  rows: Rune[][];
  label: string;
  path?: GuideIcon;
  shards?: Rune[];
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-xs text-surface-400">
        {path && <GuideImage entry={path} className="size-5 object-contain" />}
        {path && <b className="text-sm text-surface-100">{path.name}</b>}
        {label}
      </h4>
      <div className="flex grow flex-col justify-between gap-2 rounded-lg border border-surface-veil/50 bg-surface-900/75 px-1.5 pt-2.5 pb-1.5">
        {rows.map((row, index) => (
          <RuneRow key={index} row={row} />
        ))}
        {!!shards?.length && (
          <div role="group" aria-label={m.cn_draft_shards_label()} className="w-full">
            <RuneRow row={shards} shards />
          </div>
        )}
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
    <section className="@container flex grow-[4] flex-col overflow-hidden rounded-lg border border-surface-veil/70 bg-surface-800/85 shadow-xs">
      {guide.runePages.some((entry) => entry.primary.length) && (
        <div
          role="group"
          aria-label={m.cn_draft_runes_title()}
          className="flex flex-wrap gap-1.5 border-b border-surface-veil/70 bg-surface-900/35 px-2 py-1.5"
        >
          {guide.runePages.map((entry, i) => {
            const stone = entry.keystone ?? entry.primary[0]?.find((option) => option.selected);
            const content = (
              <>
                {stone && <GuideImage entry={stone} className="size-7 shrink-0 rounded-full" />}
                <span className="min-w-0 text-left leading-tight">
                  <strong className="block text-xs">
                    {stone?.name ?? m.cn_draft_runes_title()}
                  </strong>
                  <span className="block text-fine text-surface-300">
                    {entry.runePickRate && m.cn_draft_page_pick({ rate: entry.runePickRate })}
                  </span>
                  <span className="flex flex-wrap gap-x-1 text-fine text-surface-400">
                    {entry.runeWinRate && (
                      <span>
                        {m.cn_draft_winrate_label()}{" "}
                        <b className="font-medium">{entry.runeWinRate}</b>
                      </span>
                    )}
                    {entry.runeGames && (
                      <span>· {m.cn_draft_games_label({ count: entry.runeGames })}</span>
                    )}
                  </span>
                </span>
              </>
            );
            if (guide.runePages.length === 1)
              return (
                <div key={i} className="flex items-center gap-2 px-1 py-1">
                  {content}
                </div>
              );
            return (
              <button
                type="button"
                key={i}
                aria-pressed={i === index}
                onClick={() => setChoice({ guide, index: i })}
                title={entry.paths.map((path) => path.name).join(" / ")}
                className={planButton}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
      {page && <RunePageContents key={index} guide={page} />}
    </section>
  );
}

const planButton =
  "inline-flex flex-1 items-center justify-start gap-2 rounded-lg border border-surface-veil/70 bg-surface-900/80 px-2.5 py-1.5 text-xs text-surface-300 transition hover:border-accent-400/70 hover:bg-surface-900 focus-visible:outline-accent-400 aria-pressed:border-accent-400 aria-pressed:bg-accent-500/15 aria-pressed:text-surface-100 aria-pressed:shadow-xs";

function RunePageContents({ guide }: { guide: RunePage }) {
  const shards = guide.shards.flatMap((row) => row.filter((option) => option.selected));

  return (
    <section className="@container flex grow flex-col overflow-hidden bg-transparent">
      {guide.primary.length > 0 && (
        <div className="grid grow gap-2.5 p-2.5 @[330px]:grid-cols-[1.15fr_1fr]">
          <RuneTree rows={guide.primary} label={m.cn_draft_primary_label()} path={guide.paths[0]} />
          {(guide.secondary.length > 0 || shards.length > 0) && (
            <RuneTree
              rows={guide.secondary}
              label={m.cn_draft_secondary_label()}
              path={guide.paths[1]}
              shards={shards}
            />
          )}
        </div>
      )}
      {guide.primary.length === 0 && <p className="p-2">{m.cn_draft_empty_hint()}</p>}
    </section>
  );
}

/** The first three core purchase orders and the rates for each route. */
export function ItemCard({ guide, general = false }: { guide: Guide; general?: boolean }) {
  const builds = guide.builds.slice(0, 3);
  const title = general ? m.cn_draft_general_items() : m.cn_draft_build_title();
  return (
    <section
      aria-label={title}
      className="flex grow-[2] flex-col overflow-hidden rounded-lg border border-surface-veil/70 bg-surface-800/85 shadow-xs"
    >
      <table aria-label={title} className="w-full grow table-fixed border-collapse text-left">
        <thead className="border-b border-surface-veil/70 bg-surface-700/45 text-fine text-surface-300">
          <tr>
            <th
              scope="col"
              aria-label={title}
              className="px-2.5 py-1.5 text-xs font-semibold text-surface-100"
            >
              {general && <span>{m.cn_draft_general_scope()}</span>}
            </th>
            <th scope="col" className="w-14 text-right font-medium">
              {m.cn_draft_pickrate_label()}
            </th>
            <th scope="col" className="w-[4.25rem] pr-3 text-right font-medium">
              {m.cn_draft_winrate_label()}
            </th>
          </tr>
        </thead>
        <tbody>
          {builds.map((build, row) => (
            <tr
              key={row}
              className="border-t border-surface-veil/50 transition-colors hover:bg-surface-700/25"
            >
              <td className="px-2.5 py-1.5">
                <ol className="flex flex-wrap items-center gap-y-1 group-data-[desktop=true]/guide:justify-center group-data-[desktop=true]/guide:gap-x-1">
                  {build.icons.map((item, i) => (
                    <li key={i} className="flex items-center">
                      {i > 0 && (
                        <CaretRightIcon aria-hidden className="mx-0.5 size-2.5 text-surface-400" />
                      )}
                      <GuideImage
                        entry={item}
                        iconOnly
                        className="size-7 rounded-sm object-contain ring-1 ring-white/10 group-data-[desktop=true]/guide:size-9"
                      />
                    </li>
                  ))}
                </ol>
              </td>
              <td className="text-right align-middle tabular-nums">
                <strong className="block text-xs text-surface-100">{build.pickRate ?? "—"}</strong>
                {build.games && (
                  <span className="block text-fine text-surface-400">
                    {m.cn_draft_games_label({ count: build.games })}
                  </span>
                )}
              </td>
              <td className="pr-3 text-right text-xs font-semibold text-accent-400 tabular-nums">
                {build.winRate ?? "—"}
              </td>
            </tr>
          ))}
          {!builds.length && (
            <tr>
              <td colSpan={3} className="px-3 py-2 text-xs text-surface-400">
                {m.cn_draft_empty_hint()}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

export function Matchups({
  guide,
  name,
  desktop = false,
}: {
  guide: Guide;
  name: string;
  desktop?: boolean;
}) {
  const groups = [
    [m.cn_draft_weak_title({ name }), guide.weak, "text-danger-text"],
    [m.cn_draft_strong_title({ name }), guide.strong, "text-accent-400"],
  ] as const;
  return (
    <section
      className={
        desktop
          ? "grid gap-2.5 @[750px]:col-span-2 @[750px]:grid-cols-2 [&>div]:overflow-hidden [&>div]:rounded-lg [&>div]:border [&>div]:border-surface-veil/70 [&>div]:bg-surface-800/85 [&>div]:shadow-xs"
          : "overflow-hidden rounded-lg border border-surface-veil/70 bg-surface-800/85 shadow-xs"
      }
    >
      {groups.map(([label, rows, color]) => (
        <div key={label}>
          <header className="flex flex-wrap items-center justify-between gap-1 border-b border-surface-veil/60 bg-surface-700/45 px-3 py-1.5">
            <h3 className="text-xs font-semibold text-surface-100">{label}</h3>
            <span className="text-fine text-surface-400">{m.cn_draft_rate_label({ name })}</span>
          </header>
          {rows.length ? (
            <ul className="grid grid-cols-5 gap-1.5 p-2.5">
              {rows.map((row) => (
                <li
                  key={row.name}
                  className="flex min-w-0 flex-col items-center gap-1 rounded-md bg-surface-900/45 px-1 py-1.5 text-center"
                >
                  <GuideImage
                    entry={row}
                    className="size-9 rounded-full object-cover ring-1 ring-white/10"
                  />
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
  opening,
  desktop = false,
}: {
  guide: Guide;
  name: string;
  opponent: boolean;
  opening?: ReactNode;
  desktop?: boolean;
}) {
  const matchups = <Matchups guide={guide} name={name} desktop={desktop} />;
  if (desktop)
    return (
      <div className="grid gap-2 @[750px]:grid-cols-2">
        <div className="@container flex min-w-0 flex-col gap-2">
          <ItemCard guide={guide} />
          {opening}
        </div>
        <RuneCard guide={guide} />
        {matchups}
      </div>
    );
  return (
    <div className="@container space-y-1">
      <ItemCard guide={guide} />
      {opening}
      {opponent && matchups}
      <RuneCard guide={guide} />
      {!opponent && matchups}
    </div>
  );
}
