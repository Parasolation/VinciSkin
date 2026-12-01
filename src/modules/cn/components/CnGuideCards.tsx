import { CaretRightIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";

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
  shards,
}: {
  rows: Rune[][];
  label: string;
  path?: GuideIcon;
  shards?: Rune[];
  onInspect: (rune: Rune) => void;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-xs text-surface-400">
        {path && <GuideImage entry={path} className="size-5 object-contain" />}
        {path && <b className="text-sm text-surface-100">{path.name}</b>}
        {label}
      </h4>
      <div className="flex grow flex-col justify-between gap-2 rounded-md bg-surface-900 px-1 pt-2 pb-1">
        {rows.map((row, index) => (
          <RuneRow key={index} row={row} onInspect={onInspect} />
        ))}
        {!!shards?.length && (
          <div
            role="group"
            aria-label={m.cn_draft_shards_label()}
            className="flex flex-wrap items-end justify-center gap-1.5"
          >
            <span className="self-center text-fine text-surface-400">
              {m.cn_draft_shards_label()}
            </span>
            <RuneRow row={shards} onInspect={onInspect} shards />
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
    <section className="@container flex grow-[4] flex-col overflow-hidden rounded-md bg-surface-800">
      {guide.runePages.some((entry) => entry.primary.length) && (
        <div
          role="group"
          aria-label={m.cn_draft_runes_title()}
          className="flex flex-wrap gap-1 border-b border-surface-veil px-1.5 py-1"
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
      {page && <RunePageContents guide={page} />}
    </section>
  );
}

const planButton =
  "inline-flex flex-1 items-center justify-start gap-1.5 rounded-md border border-surface-veil bg-surface-900 px-2 py-1 text-xs text-surface-300 hover:border-accent-400 focus-visible:outline-accent-400 aria-pressed:border-accent-400 aria-pressed:bg-accent-500/10 aria-pressed:text-surface-100";

function RunePageContents({ guide }: { guide: RunePage }) {
  const [inspection, setInspection] = useState<{ guide: RunePage; rune: Rune } | null>(null);
  const rune = inspection?.guide === guide ? inspection.rune : undefined;
  const shards = guide.shards.flatMap((row) => row.filter((option) => option.selected));
  const inspect = (option: Rune) => setInspection({ guide, rune: option });

  return (
    <section className="@container flex grow flex-col overflow-hidden rounded-md bg-surface-800">
      {guide.primary.length > 0 && (
        <>
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-surface-veil bg-surface-800 px-2 py-1.5">
            {!rune && (
              <span className="text-fine text-surface-400">{m.cn_draft_rune_inspect()}</span>
            )}
            {rune && (
              <>
                <div className="flex items-center gap-2">
                  <GuideImage entry={rune} className="size-7 rounded-full" />
                  <div>
                    <strong className="block text-xs text-surface-100">{rune.name}</strong>
                    <span className="text-fine text-surface-400">
                      {m.cn_draft_single_rune()}
                      {rune.games && <> · {m.cn_draft_games_label({ count: rune.games })}</>}
                    </span>
                  </div>
                </div>
                <RuneRates pickRate={rune.pickRate} winRate={rune.winRate} />
              </>
            )}
          </div>
          <div className="grid grow gap-2 px-2 pt-2 @[330px]:grid-cols-[1.15fr_1fr]">
            <RuneTree
              rows={guide.primary}
              label={m.cn_draft_primary_label()}
              path={guide.paths[0]}
              onInspect={inspect}
            />
            {(guide.secondary.length > 0 || shards.length > 0) && (
              <RuneTree
                rows={guide.secondary}
                label={m.cn_draft_secondary_label()}
                path={guide.paths[1]}
                onInspect={inspect}
                shards={shards}
              />
            )}
          </div>
        </>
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
      className="flex grow-[2] flex-col overflow-hidden rounded-md border border-surface-veil bg-surface-800"
    >
      <table aria-label={title} className="w-full grow table-fixed border-collapse text-left">
        <thead className="bg-surface-700 text-fine text-surface-300">
          <tr>
            <th scope="col" className="px-2 py-1 text-xs font-semibold text-surface-100">
              {title}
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
            <tr key={row} className="border-t border-surface-veil">
              <td className="px-2 py-1">
                <ol className="flex flex-wrap items-center gap-y-1">
                  {build.icons.map((item, i) => (
                    <li key={i} className="flex items-center">
                      {i > 0 && (
                        <CaretRightIcon aria-hidden className="mx-0.5 size-2.5 text-surface-400" />
                      )}
                      <GuideImage entry={item} className="size-7 rounded-sm object-contain" />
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
  opening,
}: {
  guide: Guide;
  name: string;
  opponent: boolean;
  opening?: ReactNode;
}) {
  const matchups = <Matchups guide={guide} name={name} />;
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
