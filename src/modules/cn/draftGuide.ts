import { readRunePages } from "./draftRunePages";

export const lanes = ["top", "jungle", "mid", "adc", "support"] as const;
export type DraftLane = (typeof lanes)[number];

export interface GuideIcon {
  name: string;
  src: string | null;
}

export function guideUrl(
  slug: string,
  lane: DraftLane,
  opponent?: string,
  page: "build" | "counters" = "build",
) {
  return `https://op.gg/zh-cn/lol/champions/${encodeURIComponent(slug)}/${page}/${lane}?region=global&tier=emerald_plus&type=ranked${opponent ? "&target_champion=" + encodeURIComponent(opponent) : ""}`;
}

export function guideIcon(img: HTMLImageElement): GuideIcon {
  const src = img.getAttribute("src") ?? "";
  return {
    name: img.alt.trim(),
    src: src.startsWith("https://opgg-static.akamaized.net/meta/images/lol/") ? src : null,
  };
}

function runeRows(tree?: Element) {
  const selector = 'img[src*="/perk/"], img[src*="/perkShard/"]';
  const rows = Array.from(tree?.querySelectorAll("div") ?? []).filter(
    (row) =>
      row.children.length >= 2 &&
      Array.from(row.children).every((cell) => cell.querySelectorAll(selector).length === 1),
  );
  return rows.map((row) =>
    Array.from(row.children, (cell) => {
      const img = cell.querySelector<HTMLImageElement>(selector)!;
      const rates = cell.querySelectorAll("strong");
      const percent = (el?: Element) => el?.textContent.trim().match(/^\d+(?:\.\d+)?%$/)?.[0];
      const games = rates[1]?.nextElementSibling?.textContent.trim().match(/^[\d,]+$/)?.[0];

      return {
        ...guideIcon(img),
        selected: img.classList.contains("opacity-100"),
        winRate: percent(rates[0]),
        pickRate: percent(rates[1]),
        games,
      };
    }),
  );
}

function opponents(page: DocumentFragment, heading: string) {
  const label = Array.from(page.querySelectorAll("div")).find(
    (el) => el.childElementCount === 0 && el.textContent.trim() === heading,
  );
  const group = label?.parentElement?.nextElementSibling;
  return Array.from(group?.querySelectorAll('a[href*="target_champion="]') ?? []).flatMap(
    (link) => {
      const img = link.querySelector("img");
      const rate = link.querySelector("strong")?.textContent.trim();
      const games = link.querySelector("span > span")?.textContent.trim();
      return img?.alt && rate && /^\d+(\.\d+)?%$/.test(rate)
        ? [{ ...guideIcon(img), rate, games }]
        : [];
    },
  );
}

export function readPage(html: string, url: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const page = template.content;
  const canonical = page
    .querySelector('link[rel="canonical"]')
    ?.getAttribute("href")
    ?.split("?")[0];
  if (canonical?.toLowerCase() !== url.split("?")[0]) {
    throw new Error("OP.GG returned a different champion or position");
  }

  return page;
}

/** The counter table is from the page champion's viewpoint. Each key names their opponent. */
export function parseCounterTable(html: string, slug: string, lane: DraftLane) {
  const page = readPage(html, guideUrl(slug, lane, undefined, "counters"));
  const rows: Record<string, { winRate: number; games: number }> = {};
  for (const row of page.querySelectorAll("main li")) {
    const img = row.querySelector<HTMLImageElement>('img[src*="/champion/"]');
    const alias =
      img &&
      guideIcon(img)
        .src?.match(/\/champion\/([a-z0-9]+)\.png/i)?.[1]
        ?.toLowerCase();
    const rate = row.querySelector("strong")?.textContent.trim();
    const games = row.lastElementChild?.textContent.trim().replaceAll(",", "");
    if (alias && rate && /^\d+(?:\.\d+)?%$/.test(rate) && games && /^\d+$/.test(games)) {
      const enemyRate = Number.parseFloat(rate);
      if (enemyRate <= 100 && Number(games) > 0) {
        rows[alias] = { winRate: Math.round((100 - enemyRate) * 100) / 100, games: Number(games) };
      }
    }
  }
  if (!Object.keys(rows).length) throw new Error("No OP.GG matchup rows");
  return { rows, patch: page.querySelector("h1")?.textContent.match(/\d+\.\d+/)?.[0] };
}

/** Reads the first recommended rune page, popular item rows and matchup cards from public OP.GG markup. */
export function parseDraftGuide(html: string, slug: string, lane: DraftLane, opponent?: string) {
  const url = guideUrl(slug, lane, opponent);
  const page = readPage(html, url);
  if (opponent) {
    const expected = new URL(url);
    const retained = Array.from(page.querySelectorAll('a[href*="target_champion="]')).some(
      (link) => {
        const href = link.getAttribute("href");
        if (!href?.startsWith(expected.pathname + "?")) return false;
        return (
          new URLSearchParams(href.slice(href.indexOf("?") + 1)).get("target_champion") === opponent
        );
      },
    );
    if (!retained) throw new Error("OP.GG did not retain the opponent filter");
  }

  const tables = Array.from(page.querySelectorAll("table"));
  function itemRows(caption: string) {
    const table = tables.find((t) => t.querySelector("caption")?.textContent.trim() === caption);
    return Array.from(table?.querySelectorAll("tbody tr") ?? []);
  }

  function items(row?: Element) {
    const icons = Array.from(
      row?.querySelectorAll<HTMLImageElement>('td:first-child img[src*="/item/"]') ?? [],
      (img) => {
        const text = img.parentElement?.parentElement?.textContent.trim() ?? "";
        return { ...guideIcon(img), count: /^\d+$/.test(text) ? Number(text) : 1 };
      },
    );
    return {
      icons,
      games: row
        ?.querySelector("td:nth-child(2) span")
        ?.textContent.trim()
        .match(/^([\d,]+)\s*场比赛$/)?.[1],
      pickRate: row?.querySelector("td:nth-child(2) strong")?.textContent.trim(),
      winRate: row?.querySelector("td:nth-child(3) strong")?.textContent.trim(),
    };
  }

  const firstCell = (caption: string) =>
    tables
      .find((t) => t.querySelector("caption")?.textContent === caption)
      ?.querySelector("tbody tr td");
  const spellPairs = new Set<string>();
  const spells = tables
    .filter(
      (table) => table.querySelector("caption")?.textContent.trim() === "SummonerSpells Table",
    )
    .flatMap((table) => Array.from(table.querySelectorAll("tbody tr")))
    .flatMap((row) => {
      const icons = Array.from(
        row.querySelectorAll<HTMLImageElement>('td:first-child img[src*="/spell/"]'),
        guideIcon,
      );
      if (icons.length !== 2) return [];
      const key = icons
        .map((spell) => spell.src?.split("?")[0] ?? spell.name)
        .sort()
        .join("|");
      if (spellPairs.has(key)) return [];
      spellPairs.add(key);
      const pickRate = row
        .querySelector("td:nth-child(2) strong")
        ?.textContent.trim()
        .match(/^\d+(?:\.\d+)?%$/)?.[0];
      return [{ icons, pickRate }];
    })
    .slice(0, 2);
  const skillCell = firstCell("SkillOrder Table");
  const skillIcons = new Map(
    Array.from(skillCell?.querySelectorAll<HTMLImageElement>("img") ?? [], (img) => [
      img.parentElement?.querySelector("strong")?.textContent.trim(),
      guideIcon(img),
    ]),
  );
  const opening = Array.from(skillCell?.querySelectorAll('span > strong[translate="no"]') ?? [])
    .map((el) => el.textContent.trim())
    .filter((key) => /^[QWER]$/.test(key))
    .slice(0, 3)
    .map((key) => ({ key, icon: skillIcons.get(key) }));

  const button = page.querySelector('button img[src*="/perkStyle/"]')?.closest("button");
  const trees = Array.from(button?.nextElementSibling?.children ?? []).filter((el) =>
    el.querySelector('img[src*="/perk/"], img[src*="/perkShard/"]'),
  );
  const paths = Array.from(
    button?.querySelectorAll<HTMLImageElement>('img[src*="/perkStyle/"]') ?? [],
    guideIcon,
  );
  const keystoneImage = button?.querySelector<HTMLImageElement>('img[src*="/perk/"]');
  const rates = button?.querySelectorAll("strong");
  const primary = runeRows(trees[0]);
  const builds = itemRows("Builds Table")
    .map(items)
    .filter((build) => build.icons.length > 0);
  const core = builds[0] ?? items();
  const pages = readRunePages(page, slug);
  const weak = opponents(page, "劣势对抗");
  const strong = opponents(page, "优势对抗");
  if (!primary.length && !pages.length && !core.icons.length && !weak.length && !strong.length) {
    throw new Error("No supported guide sections");
  }

  const visibleRunes = {
    paths,
    keystone: keystoneImage ? guideIcon(keystoneImage) : null,
    primary,
    secondary: runeRows(trees[1]),
    shards: runeRows(trees[2]),
    runeGames: rates?.[0]?.nextElementSibling?.textContent.trim().match(/^([\d,]+)\s*场比赛$/)?.[1],
    runePickRate: rates?.[0]?.textContent.trim(),
    runeWinRate: rates?.[1]?.textContent.trim(),
  };

  return {
    patch: page.querySelector("h1")?.textContent.match(/\d+\.\d+/)?.[0],
    spells,
    opening,
    runePages: pages.length ? pages : [visibleRunes],
    builds,
    core,
    starter: items(itemRows("Items Table")[0]),
    boots: items(itemRows("Boots Table")[0]),
    weak,
    strong,
  };
}
