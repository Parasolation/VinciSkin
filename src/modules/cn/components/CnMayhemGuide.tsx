import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useMediaQuery } from "usehooks-ts";

import { Button } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { hexdataRanks } from "../mayhemSources";
import { GuideImage } from "./CnGuideCards";
import { CnMayhemAugments } from "./CnMayhemAugments";

export function CnMayhemGuide({
  own,
  heroes,
  buildHost,
  desktop = false,
}: {
  own: CnHero | null;
  heroes: CnHero[];
  buildHost: HTMLDivElement | null;
  desktop?: boolean;
}) {
  const [browse, setBrowse] = useState(false);
  const [choice, setChoice] = useState("");
  const [search, setSearch] = useState("");
  const ranks = useQuery(hexdataRanks);
  const wide = useMediaQuery("(min-width: 780px)");
  const split = desktop && wide;
  const slug =
    choice || own?.alias.toLowerCase() || (split ? ranks.data?.entries[0]?.key : "") || "";
  const list = !split && (browse || !slug);
  const build = useQuery(cnQueries.mayhemBuild(list ? "" : slug));
  const portraits = new Map(heroes.map((h) => [h.id, h.portraitUrl]));
  const roster =
    ranks.data?.entries.map((c, i) => ({ ...c, rank: i + 1, src: portraits.get(c.id) ?? null })) ??
    heroes.map((h) => ({
      id: h.id,
      key: h.alias.toLowerCase(),
      name: h.name,
      label: h.name,
      src: h.portraitUrl,
      rank: undefined,
      win: undefined,
      games: undefined,
    }));
  const current =
    roster.find((c) => c.key === slug) ??
    (own && !choice ? roster.find((c) => c.id === own.id) : undefined);
  const heroId = current?.id ?? (!choice ? own?.id : undefined);
  const query = list ? ranks : build;
  const term = search.trim().toLowerCase();
  const matches = roster.filter((c) => c.label.includes(term) || c.key.includes(term));

  const paths = build.data?.builds ?? [];
  const items = paths.length > 0 && (
    <section
      aria-label={[m.cn_draft_build_title(), current?.name].filter(Boolean).join(" · ")}
      className="rounded-md bg-surface-800 px-2 py-1 text-xs text-surface-100"
    >
      <ul className="mx-auto w-fit max-w-full divide-y divide-surface-veil">
        {paths.map((row, i) => (
          <li key={i} className="flex items-center justify-center gap-x-4 py-0.5">
            {row.map((item, j) => (
              <GuideImage
                key={j}
                entry={item}
                iconOnly
                className="size-5 min-w-0 rounded-sm object-contain"
              />
            ))}
          </li>
        ))}
      </ul>
    </section>
  );

  const champions = (
    <>
      <input
        aria-label={m.cn_hero_search_placeholder()}
        placeholder={m.cn_hero_search_placeholder()}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded border border-surface-veil bg-surface-800 px-2 py-1.5"
      />
      <ol
        className={
          split
            ? "grid min-h-0 content-start gap-1 overflow-y-auto"
            : "grid grid-cols-[repeat(auto-fit,minmax(142px,1fr))] gap-1"
        }
      >
        {matches.map((c) => (
          <li key={c.key}>
            <button
              type="button"
              onClick={() => {
                setChoice(c.key);
                setBrowse(false);
              }}
              aria-pressed={split ? c.key === slug : undefined}
              className="flex w-full items-center gap-1.5 rounded bg-surface-800 p-1.5 text-left hover:bg-surface-700 aria-pressed:bg-accent-500/15 aria-pressed:ring-1 aria-pressed:ring-accent-400 aria-pressed:ring-inset"
            >
              <span
                className={`w-5 text-right text-fine font-semibold tabular-nums ${
                  c.rank === 1
                    ? "text-amber-300"
                    : c.rank === 2
                      ? "text-slate-300"
                      : c.rank === 3
                        ? "text-amber-600"
                        : "text-surface-400"
                }`}
              >
                {c.rank ?? "—"}
              </span>
              <GuideImage entry={c} iconOnly className="size-7 rounded" />
              <strong className="min-w-0 flex-1 truncate">{c.name}</strong>
              <span className="text-fine text-accent-400">
                {c.win == null ? "—" : c.win.toFixed(1) + "%"}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {!matches.length && <p>{m.cn_heroes_empty()}</p>}
    </>
  );
  const heroSummary = current && (
    <div
      className={
        split
          ? "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 rounded-lg border border-surface-veil/70 bg-surface-800/85 p-2.5 shadow-xs"
          : "flex items-center gap-2.5 rounded-lg border border-surface-veil/70 bg-surface-800/85 p-2.5 shadow-xs"
      }
    >
      <GuideImage entry={current} className="row-span-2 size-10 rounded" />
      <h3 className="grow font-bold">{current.name}</h3>
      {current.win != null && current.games != null && (
        <span className={split ? "col-start-2 leading-tight" : "text-right leading-tight"}>
          <strong className="block text-sm font-semibold whitespace-nowrap text-surface-100">
            {m.cn_draft_winrate_label()} {current.win.toFixed(1)}%
          </strong>
          <span className="text-fine text-surface-400">
            #{current.rank} · {m.cn_draft_games_label({ count: current.games.toLocaleString() })}
          </span>
        </span>
      )}
    </div>
  );
  if (split)
    return (
      <div
        data-client-mayhem
        className="grid min-h-0 flex-1 grid-cols-[clamp(210px,23%,300px)_minmax(0,1fr)] gap-3"
      >
        <aside className="flex min-h-0 flex-col gap-2 rounded-xl border border-surface-veil bg-surface-900 p-3 text-xs">
          <div className="grid shrink-0 gap-1">
            {heroSummary}
            {items}
          </div>
          {own && choice && choice !== own.alias.toLowerCase() && (
            <Button
              className="self-start"
              size="xs"
              variant="outline"
              onClick={() => setChoice("")}
            >
              {own.name}
            </Button>
          )}
          {build.isError && (
            <Button className="self-start" compact size="xs" onClick={() => void build.refetch()}>
              {m.cn_draft_retry_action()}
            </Button>
          )}
          <header className="flex items-baseline justify-between gap-1">
            <h2 className="font-bold">{m.cn_mayhem_ranks()}</h2>
            <span className="text-fine text-surface-400">{ranks.data?.patch}</span>
          </header>
          {champions}
          {ranks.isError && (
            <Button compact size="xs" onClick={() => void ranks.refetch()}>
              {m.cn_draft_retry_action()}
            </Button>
          )}
        </aside>
        <section className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-xl border border-surface-veil bg-surface-900 p-3 text-xs">
          {slug && <CnMayhemAugments key={slug} slug={slug} heroId={heroId} desktop />}
          {!slug && (
            <p role="status">
              {ranks.isLoading ? m.cn_draft_loading_hint() : m.cn_draft_waiting_hint()}
            </p>
          )}
        </section>
      </div>
    );
  return (
    <aside
      data-draft-guide
      className={`flex min-h-0 min-w-0 flex-col bg-surface-900 text-xs text-surface-200 ${own ? "min-[550px]:[grid-area:guide]" : ""}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-surface-veil px-3 py-2">
        <h2 className="font-bold text-surface-100">{m.cn_mayhem_title()}</h2>
        <span className="ml-auto text-fine text-surface-400">
          {[ranks.data?.patch, ranks.data?.date].filter(Boolean).join(" · ")}
        </span>
      </header>
      <nav className="flex items-center gap-1 border-b border-surface-veil px-2 py-1">
        <Button
          size="xs"
          compact
          variant={list ? "duotone" : "ghost"}
          aria-pressed={list}
          onClick={() => setBrowse(true)}
        >
          {m.cn_mayhem_ranks()}
        </Button>
        {slug && (
          <Button
            size="xs"
            compact
            variant={list ? "ghost" : "duotone"}
            aria-pressed={!list}
            onClick={() => setBrowse(false)}
          >
            {list ? (current?.name ?? own?.name ?? slug) : m.cn_draft_tab_guide()}
          </Button>
        )}
        {own && choice && choice !== own.alias.toLowerCase() && (
          <Button
            size="xs"
            compact
            variant="ghost"
            onClick={() => {
              setChoice("");
              setBrowse(false);
            }}
          >
            {own.name}
          </Button>
        )}
      </nav>
      <div
        key={list ? "ranks" : slug}
        className={`min-h-0 flex-1 overflow-y-auto p-2 ${list ? "space-y-2" : "flex flex-col gap-2 [&>*]:shrink-0"}`}
      >
        {query.isLoading && <p role="status">{m.cn_draft_loading_hint()}</p>}
        {query.isError && (
          <div role="status">
            {m.cn_draft_empty_hint()}{" "}
            <Button size="xs" onClick={() => void query.refetch()}>
              {m.cn_draft_retry_action()}
            </Button>
          </div>
        )}
        {list && roster.length > 0 && champions}
        {!list && (
          <>
            {heroSummary}
            <CnMayhemAugments key={slug} slug={slug} heroId={heroId} />
            {items && (buildHost ? createPortal(items, buildHost) : items)}
          </>
        )}
      </div>
    </aside>
  );
}
