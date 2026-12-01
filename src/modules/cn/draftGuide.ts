export const lanes = ["top", "jungle", "mid", "adc", "support"] as const;
export type DraftLane = (typeof lanes)[number];

export function guideUrl(slug: string, lane: DraftLane) {
  return `https://op.gg/zh-cn/lol/champions/${encodeURIComponent(slug)}/build/${lane}?region=global&tier=emerald_plus&type=ranked`;
}

function imageNames(root: ParentNode | null | undefined, selector: string): string[] {
  return Array.from(root?.querySelectorAll<HTMLImageElement>(selector) ?? [], (img) =>
    img.alt.trim(),
  ).filter(Boolean);
}

function opponents(page: DocumentFragment, heading: string) {
  const label = Array.from(page.querySelectorAll("div")).find(
    (el) => el.childElementCount === 0 && el.textContent.trim() === heading,
  );
  const group = label?.parentElement?.nextElementSibling;
  return Array.from(group?.querySelectorAll('a[href*="target_champion="]') ?? []).flatMap(
    (link) => {
      const name = link.querySelector("img")?.alt;
      const rate = link.querySelector("strong")?.textContent.trim();
      const games = link.querySelector("span > span")?.textContent.trim();
      return name && rate && /^\d+(\.\d+)?%$/.test(rate) ? [{ name, rate, games }] : [];
    },
  );
}

/** Extracts text from OP.GG's server-rendered guide in an inert template. */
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
    const names = Array.from(
      row?.querySelectorAll<HTMLImageElement>('td:first-child img[src*="/item/"]') ?? [],
    )
      .map((img) => {
        const count = img.parentElement?.parentElement?.textContent.trim();
        return count && /^\d+$/.test(count) ? `${img.alt} ×${count}` : img.alt;
      })
      .filter(Boolean);
    return { names, pickRate: row?.querySelector("td:nth-child(2) strong")?.textContent.trim() };
  }

  const runeButton = page.querySelector('button img[src*="/perkStyle/"]')?.closest("button");
  const runePanel = runeButton?.parentElement;
  const paths = imageNames(runeButton, 'img[src*="/perkStyle/"]');
  const runes = imageNames(runePanel, 'img.opacity-100[src*="/perk/"]');
  const shards = imageNames(runePanel, 'img.opacity-100[src*="/perkShard/"]').slice(0, 3);
  const core = items("Builds Table");
  const weak = opponents(page, "劣势对抗");
  const strong = opponents(page, "优势对抗");

  if (!runes.length && !core.names.length && !weak.length && !strong.length) {
    throw new Error("No supported guide sections");
  }

  return {
    patch: page.querySelector("h1")?.textContent.match(/\d+\.\d+/)?.[0],
    paths,
    runes,
    shards,
    core,
    starter: items("Items Table"),
    boots: items("Boots Table"),
    weak,
    strong,
  };
}
