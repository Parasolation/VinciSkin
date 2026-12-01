import { CaretRightIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";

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

function RuneTree({
  rows,
  label,
  path,
}: {
  rows: Guide["primary"];
  label: string;
  path?: GuideIcon;
}) {
  return (
    <div className="flex min-w-0 flex-col justify-end gap-1.5 px-1">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="flex items-center justify-evenly gap-0.5">
          {row.map((rune, i) => (
            <GuideImage
              key={i}
              entry={rune}
              hint={rune.selected ? m.cn_draft_selected_hint({ name: rune.name }) : rune.name}
              className={`aspect-square w-[clamp(16px,6cqw,28px)] rounded-full object-cover ${rune.selected ? "bg-surface-950 ring-1 ring-accent-400" : "opacity-40 grayscale"}`}
            />
          ))}
        </div>
      ))}
      <p className="flex items-center justify-center gap-1 pt-1 text-xs text-surface-300">
        {path && <GuideImage entry={path} className="size-4 object-contain" />}
        {label}
      </p>
    </div>
  );
}

export function RuneCard({ guide }: { guide: Guide }) {
  return (
    <section className="overflow-hidden rounded-md bg-surface-800">
      <header className="flex items-center justify-between gap-2 border-b border-surface-veil px-3 py-2">
        <h3 className="flex items-center gap-2 font-semibold text-surface-100">
          {guide.keystone && (
            <GuideImage entry={guide.keystone} className="size-8 rounded-full bg-surface-950" />
          )}
          {guide.keystone?.name ?? m.cn_draft_runes_title()}
        </h3>
        <div className="flex gap-3 text-center text-fine leading-tight text-surface-400">
          {guide.runePickRate && (
            <div>
              <strong className="block text-xs text-surface-100">{guide.runePickRate}</strong>
              {m.cn_draft_pickrate_label()}
            </div>
          )}
          {guide.runeWinRate && (
            <div>
              <strong className="block text-xs text-accent-400">{guide.runeWinRate}</strong>
              {m.cn_draft_winrate_label()}
            </div>
          )}
        </div>
      </header>
      {guide.primary.length ? (
        <div className="grid grid-cols-[1.22fr_1fr_1fr] divide-x divide-surface-veil px-1 py-2.5">
          <RuneTree
            rows={guide.primary}
            path={guide.paths[0]}
            label={guide.paths[0]?.name ?? m.cn_draft_primary_label()}
          />
          <RuneTree
            rows={guide.secondary}
            path={guide.paths[1]}
            label={guide.paths[1]?.name ?? m.cn_draft_secondary_label()}
          />
          <RuneTree rows={guide.shards} label={m.cn_draft_shards_label()} />
        </div>
      ) : (
        <p className="p-2">{m.cn_draft_empty_hint()}</p>
      )}
    </section>
  );
}

export function ItemCard({ guide }: { guide: Guide }) {
  const builds = [
    [m.cn_draft_starter_label(), guide.starter],
    [m.cn_draft_boots_label(), guide.boots],
    [m.cn_draft_core_label(), guide.core],
  ] as const;
  return (
    <section className="overflow-hidden rounded-md bg-surface-800">
      <header className="flex items-center gap-3 bg-surface-700 px-3 py-1.5 text-fine text-surface-300">
        <h3 className="mr-auto text-xs font-semibold text-surface-100">
          {m.cn_draft_build_title()}
        </h3>
        <span className="w-12 text-right">{m.cn_draft_pickrate_label()}</span>
        <span className="w-12 text-right">{m.cn_draft_winrate_label()}</span>
      </header>
      {builds.map(([label, build]) => (
        <div
          key={label}
          className="flex items-center gap-3 border-t border-surface-veil px-3 py-1.5"
        >
          <span className="shrink-0 text-xs text-surface-300">{label}</span>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5">
            {build.icons.map((item, i) => (
              <Fragment key={i}>
                {i > 0 && build === guide.core && (
                  <CaretRightIcon aria-hidden className="size-3 text-surface-400" />
                )}
                <span className="relative">
                  <GuideImage entry={item} className="size-8 rounded-sm object-cover" />
                  {item.count > 1 && (
                    <b className="absolute right-0 bottom-0 rounded-sm bg-surface-950 px-0.5 text-fine leading-none text-surface-50">
                      ×{item.count}
                    </b>
                  )}
                </span>
              </Fragment>
            ))}
            {!build.icons.length && <span className="text-fine">{m.cn_draft_empty_hint()}</span>}
          </div>
          <span className="w-12 text-right text-xs font-medium tabular-nums">
            {build.pickRate ?? "—"}
          </span>
          <span className="w-12 text-right text-xs font-semibold text-accent-400 tabular-nums">
            {build.winRate ?? "—"}
          </span>
        </div>
      ))}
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
      {opponent && matchups}
      <RuneCard guide={guide} />
      <ItemCard guide={guide} />
      {!opponent && matchups}
    </div>
  );
}
