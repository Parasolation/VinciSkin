export const lanes = ["top", "jungle", "mid", "adc", "support"] as const;
export type DraftLane = (typeof lanes)[number];

export interface GuideIcon {
  name: string;
  src: string | null;
}

export function guideUrl(slug: string, lane: DraftLane) {
  return `https://op.gg/zh-cn/lol/champions/${encodeURIComponent(slug)}/build/${lane}?region=global&tier=emerald_plus&type=ranked`;
}

function icon(img: HTMLImageElement): GuideIcon {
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
    Array.from(row.querySelectorAll<HTMLImageElement>(selector), (img) => ({
      ...icon(img),
      selected: img.classList.contains("opacity-100"),
    })),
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
      return img?.alt && rate && /^\d+(\.\d+)?%$/.test(rate) ? [{ ...icon(img), rate, games }] : [];
    },
  );
}

/** Reads the first recommended rune page, popular item rows and matchup cards from public OP.GG markup. */
export function parseDraftGuide(html: string, slug: string, lane: DraftLane) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const page = template.content;
  const canonical = page
    .querySelector('link[rel="canonical"]')
    ?.getAttribute("href")
    ?.split("?")[0];
  if (canonical?.toLowerCase() !== guideUrl(slug, lane).split("?")[0]) {
    throw new Error("OP.GG returned a different champion or position");
  }

  const tables = Array.from(page.querySelectorAll("table"));
  function items(caption: string) {
    const table = tables.find((t) => t.querySelector("caption")?.textContent === caption);
    const row = table?.querySelector("tbody tr");
    const icons = Array.from(
      row?.querySelectorAll<HTMLImageElement>('td:first-child img[src*="/item/"]') ?? [],
      (img) => {
        const text = img.parentElement?.parentElement?.textContent.trim() ?? "";
        return { ...icon(img), count: /^\d+$/.test(text) ? Number(text) : 1 };
      },
    );
    return {
      icons,
      pickRate: row?.querySelector("td:nth-child(2) strong")?.textContent.trim(),
      winRate: row?.querySelector("td:nth-child(3) strong")?.textContent.trim(),
    };
  }

  const button = page.querySelector('button img[src*="/perkStyle/"]')?.closest("button");
  const trees = Array.from(button?.nextElementSibling?.children ?? []).filter((el) =>
    el.querySelector('img[src*="/perk/"], img[src*="/perkShard/"]'),
  );
  const paths = Array.from(
    button?.querySelectorAll<HTMLImageElement>('img[src*="/perkStyle/"]') ?? [],
    icon,
  );
  const keystoneImage = button?.querySelector<HTMLImageElement>('img[src*="/perk/"]');
  const rates = button?.querySelectorAll("strong");
  const primary = runeRows(trees[0]);
  const core = items("Builds Table");
  const weak = opponents(page, "劣势对抗");
  const strong = opponents(page, "优势对抗");
  if (!primary.length && !core.icons.length && !weak.length && !strong.length) {
    throw new Error("No supported guide sections");
  }

  return {
    patch: page.querySelector("h1")?.textContent.match(/\d+\.\d+/)?.[0],
    paths,
    keystone: keystoneImage ? icon(keystoneImage) : null,
    primary,
    secondary: runeRows(trees[1]),
    shards: runeRows(trees[2]),
    runePickRate: rates?.[0]?.textContent.trim(),
    runeWinRate: rates?.[1]?.textContent.trim(),
    core,
    starter: items("Items Table"),
    boots: items("Boots Table"),
    weak,
    strong,
  };
}
