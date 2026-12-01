import { ArrowsLeftRightIcon, CaretLeftIcon, CaretRightIcon, XIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

import { Spinner } from "@/components";
import { errorSummary, m } from "@/i18n";
import { api, type CnSkin } from "@/lib/tauri";

import { useApplyCnSkin, useCnHeroes, useCnHeroSkins, useHeroSwap, useRestoreCnSkin } from "../api";
import { cnQueries } from "../api/queries";
import { qualityLabel, skinCards } from "../skins";
import { CnDraftGuide } from "./CnDraftGuide";

const EMPTY_ENEMIES = [0, 0, 0, 0, 0];
const APPLY_DEBOUNCE_MS = 450;

/**
 * Floating champ-select skin picker docked beside the League client.
 *
 * Clicking a skin or chroma updates the preview immediately and debounces the
 * actual overlay write so rapid browsing never queues redundant rebuilds.
 */
export function CnOverlayWindow() {
  const [skinOnRight, setSkinOnRight] = useLocalStorage("vinciskin-draft-skin-on-right", true);
  const status = useQuery(cnQueries.overlayStatus());
  const draft = status.data?.running ? status.data : null;
  const championId = draft?.currentChampion ?? null;
  const [browsedSkinId, setBrowsedSkinId] = useState<number | null>(null);
  const [hoveredChroma, setHoveredChroma] = useState<CnSkin | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null,
  );
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  const heroes = useCnHeroes();
  const hero = useMemo(
    () => heroes.data?.heroes.find((candidate) => candidate.id === championId) ?? null,
    [heroes.data, championId],
  );

  const skins = useCnHeroSkins(hero?.id ?? null);
  const swap = useHeroSwap(hero?.alias ?? null);
  const apply = useApplyCnSkin();
  const restore = useRestoreCnSkin();

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setBrowsedSkinId(null);
    setHoveredChroma(null);
    setStatusText(null);
    setFeedback(null);
  }, [championId]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const cards = useMemo(() => {
    if (!skins.data) return [];
    return skinCards(skins.data.skins);
  }, [skins.data]);

  const appliedSkinId =
    hero !== null && swap?.state === "applied" && swap.skin !== null
      ? hero.id * 1000 + swap.skin
      : null;

  const effectiveSkinId = browsedSkinId ?? appliedSkinId ?? cards[0]?.skin.skinId ?? null;

  const activeCard = useMemo(() => {
    if (effectiveSkinId === null) return cards[0] ?? null;
    return (
      cards.find(
        (card) =>
          card.skin.skinId === effectiveSkinId ||
          card.chromas.some((chroma) => chroma.skinId === effectiveSkinId),
      ) ??
      cards[0] ??
      null
    );
  }, [cards, effectiveSkinId]);

  const activeIndex = useMemo(() => {
    if (!activeCard) return 0;
    const idx = cards.findIndex((c) => c.skin.skinId === activeCard.skin.skinId);
    return idx >= 0 ? idx : 0;
  }, [cards, activeCard]);

  function stepSkin(delta: number) {
    if (cards.length === 0) return;
    const nextIndex = (activeIndex + delta + cards.length) % cards.length;
    const nextCard = cards[nextIndex];
    if (nextCard) {
      setHoveredChroma(null);
      setBrowsedSkinId(nextCard.skin.skinId);
    }
  }

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeIndex]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest("[data-draft-guide]")) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepSkin(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepSkin(1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  /* Default featured preview shows the base skin splash; hovering a chroma previews it immediately. */
  const previewEntry: CnSkin | null = hoveredChroma ?? activeCard?.skin ?? null;

  function showFeedback(kind: "success" | "error", text: string) {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback({ kind, text });
    if (kind === "success") {
      feedbackTimerRef.current = setTimeout(() => {
        setFeedback(null);
      }, 2500);
    }
  }

  function scheduleApply(picked: CnSkin) {
    if (hero === null) return;

    setBrowsedSkinId(picked.skinId);
    setStatusText(m.cn_overlay_applying_label());
    setFeedback(null);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    const targetHero = hero;
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      if (picked.isBase) {
        restore.mutate(
          { alias: targetHero.alias },
          {
            onSuccess: () => {
              setStatusText(m.cn_overlay_restored_label());
              showFeedback("success", m.cn_overlay_restored_hint());
            },
            onError: (error) => {
              const detail = errorSummary(error);
              setStatusText(detail);
              showFeedback("error", m.cn_overlay_restore_error_hint({ detail }));
            },
          },
        );
      } else {
        apply.mutate(
          { alias: targetHero.alias, heroId: picked.heroId, skinId: picked.skinId },
          {
            onSuccess: () => {
              setStatusText(m.cn_overlay_applied_label());
              showFeedback("success", m.cn_overlay_applied_hint({ name: picked.name }));
            },
            onError: (error) => {
              const detail = errorSummary(error);
              setStatusText(detail);
              showFeedback("error", m.cn_overlay_apply_error_hint({ detail }));
            },
          },
        );
      }
    }, APPLY_DEBOUNCE_MS);
  }

  return (
    <div
      className="relative flex h-screen flex-col overflow-hidden border border-amber-500/30 bg-[#091428] text-[#f0e6d2] select-none"
      data-ui="CnOverlayWindow"
    >
      {/* League-client-inspired draggable header */}
      <header
        data-tauri-drag-region
        className="flex shrink-0 items-center gap-2.5 border-b border-amber-500/20 bg-[#0a1428] px-3 py-1.5"
      >
        {hero?.portraitUrl ? (
          <img
            src={hero.portraitUrl}
            alt={hero.name}
            data-tauri-drag-region
            className="h-7 w-7 rounded-full border border-amber-400/50 object-cover"
          />
        ) : (
          <div
            data-tauri-drag-region
            className="h-7 w-7 rounded-full border border-amber-400/30 bg-[#1e2328]"
          />
        )}

        <div data-tauri-drag-region className="min-w-0 flex-1">
          <div
            data-tauri-drag-region
            className="truncate text-sm font-semibold tracking-wide text-[#f0e6d2]"
          >
            {hero ? hero.name : m.cn_overlay_waiting_label()}
          </div>
          <div data-tauri-drag-region className="truncate text-[11px] text-[#a09b8c]">
            {!hero
              ? m.cn_draft_prepare_hint()
              : (statusText ??
                (appliedSkinId ? m.cn_overlay_custom_label() : m.cn_overlay_choose_hint()))}
          </div>
        </div>

        {hero && (
          <button
            type="button"
            aria-label={m.cn_draft_skin_right()}
            aria-pressed={skinOnRight}
            title={m.cn_draft_swap_columns()}
            onClick={() => setSkinOnRight((right) => !right)}
            className="hidden size-7 items-center justify-center rounded text-surface-300 hover:bg-surface-700 min-[550px]:inline-flex"
          >
            <ArrowsLeftRightIcon className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => void api.cn.dismissOverlay()}
          title={m.cn_overlay_hide_action()}
          className="flex h-6 w-6 items-center justify-center rounded text-[#a09b8c] transition hover:bg-white/10 hover:text-[#f0e6d2]"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </header>

      <main
        data-skin-side={skinOnRight ? "right" : "left"}
        className={
          hero
            ? "grid min-h-0 flex-1 grid-rows-[minmax(120px,0.65fr)_minmax(0,1fr)] min-[550px]:grid-rows-[minmax(0,1fr)_auto] min-[550px]:gap-x-px min-[550px]:data-[skin-side=left]:grid-cols-[minmax(0,0.84fr)_minmax(0,1fr)] min-[550px]:data-[skin-side=left]:[grid-template-areas:'skin_guide'_'setup_setup'] min-[550px]:data-[skin-side=right]:grid-cols-[minmax(0,1fr)_minmax(0,0.84fr)] min-[550px]:data-[skin-side=right]:[grid-template-areas:'guide_skin'_'setup_setup']"
            : "grid min-h-0 flex-1 grid-rows-1"
        }
      >
        <div
          className={
            hero
              ? "relative flex min-h-0 min-w-0 flex-col overflow-hidden min-[550px]:[grid-area:skin]"
              : "hidden"
          }
        >
          {skins.isPending || !hero ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[#a09b8c]">
              {hero && <Spinner size="sm" />}
              <span>{hero ? m.cn_overlay_loading_hint() : m.cn_overlay_waiting_hint()}</span>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Client-style carousel: left/right arrows + clickable 308:560 featured skin card */}
              {previewEntry && (
                <div
                  className="[container-type:size] relative flex min-h-0 flex-1 items-center justify-center overflow-hidden border-b border-amber-500/20 bg-[#010a13] px-3 py-3"
                  onWheel={(event) => {
                    if (Math.abs(event.deltaY) > 4 || Math.abs(event.deltaX) > 4) {
                      stepSkin(event.deltaY > 0 || event.deltaX > 0 ? 1 : -1);
                    }
                  }}
                >
                  {previewEntry.artUrl && (
                    <img
                      src={previewEntry.artUrl}
                      alt=""
                      aria-hidden
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-lg"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => stepSkin(-1)}
                    title={m.cn_overlay_prev_action()}
                    className="absolute left-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#c8aa6e]/40 bg-[#091428]/85 text-[#c8aa6e] transition hover:border-[#c8aa6e] hover:bg-[#1e2328]"
                  >
                    <CaretLeftIcon className="h-5 w-5" weight="bold" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scheduleApply(activeCard?.skin ?? previewEntry)}
                    title={m.cn_overlay_apply_action()}
                    className={`relative aspect-[308/560] w-[min(100%,55cqh)] shrink-0 cursor-pointer overflow-hidden rounded-md border bg-[#091428] text-left shadow-xl transition ${
                      appliedSkinId === activeCard?.skin.skinId ||
                      activeCard?.chromas.some((c) => c.skinId === appliedSkinId)
                        ? "border-[#c8aa6e] ring-1 ring-[#c8aa6e]/50"
                        : "border-[#c8aa6e]/40 hover:border-[#c8aa6e]"
                    }`}
                  >
                    {previewEntry.artUrl ? (
                      <img
                        src={previewEntry.artUrl}
                        alt={previewEntry.name}
                        className={`h-full w-full object-contain ${hoveredChroma ? "p-1.5" : ""}`}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[#5b5a56]">
                        {m.cn_overlay_no_art_hint()}
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#091428] via-[#091428]/85 to-transparent" />
                    <div className="absolute inset-x-2.5 bottom-2">
                      <div className="truncate text-xs font-semibold text-[#f0e6d2] drop-shadow">
                        {previewEntry.name}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="text-[#c8aa6e]">
                          {previewEntry.isBase
                            ? m.cn_overlay_base_label()
                            : qualityLabel(previewEntry.quality)}
                        </span>
                        <span className="text-[#a09b8c]">
                          {appliedSkinId !== null &&
                          (appliedSkinId === activeCard?.skin.skinId ||
                            activeCard?.chromas.some((c) => c.skinId === appliedSkinId))
                            ? m.cn_overlay_active_label()
                            : m.cn_overlay_cover_hint()}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => stepSkin(1)}
                    title={m.cn_overlay_next_action()}
                    className="absolute right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#c8aa6e]/40 bg-[#091428]/85 text-[#c8aa6e] transition hover:border-[#c8aa6e] hover:bg-[#1e2328]"
                  >
                    <CaretRightIcon className="h-5 w-5" weight="bold" />
                  </button>
                </div>
              )}

              {/* Chroma thumbnail strip when the active skin has chromas */}
              {activeCard && activeCard.chromas.length > 0 && (
                <div
                  className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-b border-amber-500/15 bg-[#0a1428]/80 px-3 py-1"
                  onMouseLeave={() => setHoveredChroma(null)}
                >
                  <button
                    type="button"
                    title={activeCard.skin.name}
                    onMouseEnter={() => setHoveredChroma(null)}
                    onClick={() => scheduleApply(activeCard.skin)}
                    className={`h-8 w-8 overflow-hidden rounded border transition ${
                      effectiveSkinId === activeCard.skin.skinId
                        ? "border-[#c8aa6e] ring-1 ring-[#c8aa6e]/60"
                        : "border-[#3c3c41] opacity-80 hover:border-[#c8aa6e]/60 hover:opacity-100"
                    }`}
                  >
                    {activeCard.skin.artUrl ? (
                      <img
                        src={activeCard.skin.artUrl}
                        alt={activeCard.skin.name}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-[#1e2328] text-[10px]">
                        {m.cn_overlay_base_icon()}
                      </span>
                    )}
                  </button>
                  {activeCard.chromas.map((chroma) => {
                    const selected = effectiveSkinId === chroma.skinId;
                    return (
                      <button
                        key={chroma.skinId}
                        type="button"
                        title={chroma.name}
                        onMouseEnter={() => setHoveredChroma(chroma)}
                        onClick={() => scheduleApply(chroma)}
                        className={`h-8 w-8 overflow-hidden rounded border transition ${
                          selected
                            ? "border-[#c8aa6e] ring-1 ring-[#c8aa6e]/60"
                            : "border-[#3c3c41] opacity-80 hover:border-[#c8aa6e]/60 hover:opacity-100"
                        }`}
                      >
                        {chroma.artUrl ? (
                          <img
                            src={chroma.artUrl}
                            alt={chroma.name}
                            loading="lazy"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <span className="block h-full w-full bg-[#1e2328]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {feedback && (
                <div
                  className={`pointer-events-none absolute top-14 left-1/2 z-20 max-w-[85%] -translate-x-1/2 truncate rounded-full border px-3 py-1 text-center text-xs font-medium shadow-lg backdrop-blur-xs ${
                    feedback.kind === "success"
                      ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-300"
                      : "border-rose-500/40 bg-rose-950/90 text-rose-300"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* Horizontal skin strip at the bottom (client-style quick jump) */}
              <div className="shrink-0 overflow-x-auto bg-[#0a1428] px-2 pt-1 pb-2">
                <ul className="flex gap-1">
                  {cards.map((card) => {
                    const isSelected =
                      effectiveSkinId === card.skin.skinId ||
                      card.chromas.some((chroma) => chroma.skinId === effectiveSkinId);

                    return (
                      <li key={card.skin.skinId} className="shrink-0">
                        <button
                          ref={isSelected ? activeThumbRef : null}
                          type="button"
                          title={card.skin.name}
                          onClick={() => {
                            setHoveredChroma(null);
                            setBrowsedSkinId(card.skin.skinId);
                          }}
                          className={`relative block h-11 w-9 overflow-hidden rounded border transition ${
                            isSelected
                              ? "border-[#c8aa6e] ring-1 ring-[#c8aa6e]/60"
                              : "border-[#3c3c41]/80 opacity-65 hover:border-[#c8aa6e]/60 hover:opacity-100"
                          }`}
                        >
                          {card.skin.artUrl ? (
                            <img
                              src={card.skin.artUrl}
                              alt={card.skin.name}
                              loading="lazy"
                              className="h-full w-full object-cover object-top"
                            />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>
        <CnDraftGuide
          hasSkinColumn
          own={hero}
          heroes={heroes.data?.heroes ?? []}
          enemies={draft?.enemies ?? EMPTY_ENEMIES}
          rosterFailed={heroes.isError}
          retryRoster={() => void heroes.refetch()}
        />
      </main>
    </div>
  );
}
