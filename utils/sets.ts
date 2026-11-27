import { type SetRow } from "../database";

export type GameDataSets = {
  mainSets: string[];
  extraBoosters: string[];
  starterDecks: string[];
  premiumBoosters: string[];
};

export type PacksJson = Record<
  string,
  { title_parts?: { label?: string | null; title?: string | null } }
>;

const SET_PATTERN = /(OP|EB|ST|PRB)-?(\d+)/g;

const byNumber = (a: string, b: string): number =>
  Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, ""));

// Turns punk-records' packs.json into set rows. Labels are usually a single
// set ("OP-01"), but some packs carry two ("OP14-EB04"): both sets are listed,
// but only the first takes the pack title, since the second (EB04) is shared
// by several packs and has no pack of its own. Packs without a label (promos,
// "other product") are skipped.
export const parsePacks = (packs: PacksJson): SetRow[] => {
  const names = new Map<string, string | null>();

  for (const pack of Object.values(packs)) {
    const label = pack.title_parts?.label;
    if (!label) continue;
    const title = pack.title_parts?.title ?? null;

    [...label.matchAll(SET_PATTERN)].forEach(([, prefix, num], index) => {
      const setId = `${prefix}${num.padStart(2, "0")}`;
      const name = index === 0 ? title : null;
      if (!names.has(setId) || names.get(setId) === null) {
        names.set(setId, name);
      }
    });
  }

  return [...names].map(([set_id, name]) => ({ set_id, name }));
};

// Groups set rows into the four lists the screens use, ordered by number.
export const groupSets = (rows: SetRow[]): GameDataSets => {
  const withPrefix = (prefix: string): string[] =>
    rows
      .map((row) => row.set_id)
      .filter((id) => id.startsWith(prefix))
      .sort(byNumber);

  return {
    mainSets: withPrefix("OP"),
    extraBoosters: withPrefix("EB"),
    starterDecks: withPrefix("ST"),
    premiumBoosters: withPrefix("PRB"),
  };
};
