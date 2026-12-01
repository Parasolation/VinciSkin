// @vitest-environment happy-dom
import { expect, it } from "vitest";

import { isMayhemQueue, mayhemUrl, parseMayhemBuild, parseMayhemRanks } from "./mayhemGuide";

it("keeps ranked and ordinary ARAM separate from Mayhem", () => {
  for (const queue of [420, 440, 450, undefined]) expect(isMayhemQueue(queue)).toBe(false);
  for (const queue of [2400, 2401, 2410]) expect(isMayhemQueue(queue)).toBe(true);
});

it("reads the Mayhem tier list in rank order from streamed records", () => {
  const entry = { key: "malphite", name: "Malphite", image_url: "", rank: 2, tier: 4 };
  const record =
    "5:" + JSON.stringify([{ champions: [entry, { ...entry, key: "teemo", rank: 1 }] }]) + "\n";
  const chunks = [record.slice(0, 20), record.slice(20)].map(
    (v) => "<script>self.__next_f.push(" + JSON.stringify([1, v]) + ")</script>",
  );
  const html = '<link rel="canonical" href="' + mayhemUrl() + '">' + chunks.join("");
  expect(parseMayhemRanks(html).map((c) => c.key)).toEqual(["teemo", "malphite"]);
});

it("reads the selected champion's augments and item paths, and rejects another champion's page", () => {
  const cdn = "https://opgg-static.akamaized.net/meta/images/lol/latest/";
  const html =
    '<link rel="canonical" href="' +
    mayhemUrl("malphite") +
    '"><ul><li><img src="' +
    cdn +
    'aram-augment/a.png" alt="Refresh"></li></ul><table><caption>Builds Table</caption><tbody><tr><td><img src="' +
    cdn +
    'item/3118.png" alt="Malignance"></td></tr></tbody></table>';
  expect(parseMayhemBuild(html, "malphite")).toMatchObject({
    augments: [{ name: "Refresh" }],
    builds: [[{ name: "Malignance" }]],
  });
  expect(() => parseMayhemBuild(html, "teemo")).toThrow();
});
