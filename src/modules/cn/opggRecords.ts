/** Read matching JSON records from OP.GG’s streamed data without executing page scripts. */
export function* opggRecords(page: DocumentFragment, marker: string): Generator<unknown> {
  const chunks: string[] = [];
  for (const script of page.querySelectorAll("script")) {
    const match = script.textContent.trim().match(/^self\.__next_f\.push\((\[1,[\s\S]*\])\);?$/);
    if (!match) continue;
    try {
      const chunk: unknown = JSON.parse(match[1]);
      if (Array.isArray(chunk) && typeof chunk[1] === "string") chunks.push(chunk[1]);
    } catch {
      continue;
    }
  }

  for (const line of chunks.join("").split("\n")) {
    if (!line.includes(marker)) continue;
    try {
      yield JSON.parse(line.slice(line.indexOf(":") + 1));
    } catch {
      continue;
    }
  }
}
