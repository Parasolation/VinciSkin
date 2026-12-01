import { CaretRightIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button, ExternalLink } from "@/components";
import { m } from "@/i18n";
import type { CnHero } from "@/lib/tauri";

import { cnQueries } from "../api/queries";
import { mayhemUrl } from "../mayhemGuide";
import { GuideImage } from "./CnGuideCards";

export function CnMayhemGuide({ own }: { own: CnHero | null }) {
  const [browse, setBrowse] = useState(false);
  const [choice, setChoice] = useState("");
  const [search, setSearch] = useState("");
  const ranks = useQuery(cnQueries.mayhemRanks());
  const slug = choice || own?.alias.toLowerCase() || "";
  const list = browse || !slug;
  const build = useQuery(cnQueries.mayhemBuild(list ? "" : slug));
  const current = ranks.data?.find((c) => c.key === slug);
  const query = list ? ranks : build;
  const term = search.trim().toLowerCase();

  const matches = ranks.data?.filter((c) => c.name.includes(term) || c.key.includes(term)) ?? [];

  return (
    <aside
      data-draft-guide
      className={`flex min-h-0 min-w-0 flex-col bg-surface-900 text-xs text-surface-200 ${own ? "min-[550px]:[grid-area:guide]" : ""}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-surface-veil px-3 py-2">
        <h2 className="font-bold text-surface-100">{m.cn_mayhem_title()}</h2>
        <ExternalLink href={mayhemUrl(list ? undefined : slug)} className="text-fine">
          OP.GG
        </ExternalLink>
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
        {list && ranks.data && (
          <>
            <input
              aria-label={m.cn_hero_search_placeholder()}
              placeholder={m.cn_hero_search_placeholder()}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded border border-surface-veil bg-surface-800 px-2 py-1.5"
            />
            <ol className="grid grid-cols-[repeat(auto-fit,minmax(142px,1fr))] gap-1">
              {matches.map((c) => (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setChoice(c.key);
                      setBrowse(false);
                    }}
                    className="flex w-full items-center gap-1.5 rounded bg-surface-800 p-1.5 text-left hover:bg-surface-700"
                  >
                    <span className="w-5 text-right text-fine text-surface-400 tabular-nums">
                      {c.rank}
                    </span>
                    <GuideImage entry={c} className="size-7 rounded" />
                    <strong className="min-w-0 flex-1 truncate">{c.name}</strong>
                    <span className="text-fine text-accent-400">
                      {m.cn_mayhem_tier({ tier: c.tier })}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {!matches.length && <p>{m.cn_heroes_empty()}</p>}
          </>
        )}
        {!list && build.data && (
          <>
            {current && (
              <div className="flex items-center gap-2 rounded-md bg-surface-800 p-2">
                <GuideImage entry={current} className="size-10 rounded" />
                <h3 className="grow font-bold">{current.name}</h3>
                <span className="text-surface-400">#{current.rank}</span>
                <strong className="text-accent-400">
                  {m.cn_mayhem_tier({ tier: current.tier })}
                </strong>
              </div>
            )}
            {build.data.augments.length > 0 && (
              <section className="rounded-md bg-surface-800 p-2">
                <h3 className="mb-2 font-semibold">{m.cn_mayhem_augments()}</h3>
                <ul className="grid grid-cols-2 gap-1">
                  {build.data.augments.map((a) => (
                    <li
                      key={a.src}
                      className="flex items-center gap-2 rounded bg-surface-900 p-1.5"
                    >
                      <GuideImage entry={a} className="size-8 rounded" />
                      <span>{a.name}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {build.data.builds.length > 0 && (
              <section className="rounded-md bg-surface-800 p-2">
                <h3 className="mb-1 font-semibold">{m.cn_draft_build_title()}</h3>
                <ul className="divide-y divide-surface-veil">
                  {build.data.builds.map((row, i) => (
                    <li key={i} className="flex items-stretch py-1.5">
                      {row.map((item, j) => (
                        <span
                          key={j}
                          className="relative flex min-w-0 flex-1 flex-col items-center gap-0.5"
                        >
                          {j > 0 && (
                            <CaretRightIcon className="absolute top-1/2 left-0 size-3 -translate-y-1/2 text-surface-400" />
                          )}
                          <GuideImage entry={item} className="size-8 rounded-sm" />
                          <span className="max-w-full truncate px-1 text-fine text-surface-300">
                            {item.name}
                          </span>
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {(build.data.starter.length > 0 || build.data.boots.length > 0) && (
              <div className="mt-auto flex gap-2">
                {(
                  [
                    [m.cn_draft_starter_label(), build.data.starter],
                    [m.cn_draft_boots_label(), build.data.boots],
                  ] as const
                ).map(([label, items]) => {
                  return (
                    items.length > 0 && (
                      <section key={label} className="flex-1 rounded-md bg-surface-800 p-2">
                        <h3 className="mb-2 font-semibold">{label}</h3>
                        <div className="flex gap-1">
                          {items.map((item, i) => (
                            <GuideImage key={i} entry={item} className="size-7 rounded-sm" />
                          ))}
                        </div>
                      </section>
                    )
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
