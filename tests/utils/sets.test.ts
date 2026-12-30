import { groupSets, parsePacks, type PacksJson } from "../../utils/sets";

const pack = (
  label: string | null,
  title: string | null = null,
): PacksJson[string] => ({ title_parts: { label, title } });

describe("parsePacks", () => {
  it("makes one row per set with the pack title as its name", () => {
    const rows = parsePacks({
      a: pack("OP-01", "ROMANCE DAWN"),
      b: pack("ST-10", "Ultra Deck The Three Captains"),
      c: pack("PRB-01", "ONE PIECE CARD THE BEST"),
    });

    expect(rows).toEqual([
      { set_id: "OP01", name: "ROMANCE DAWN" },
      { set_id: "ST10", name: "Ultra Deck The Three Captains" },
      { set_id: "PRB01", name: "ONE PIECE CARD THE BEST" },
    ]);
  });

  it("lists both sets of a combined label but names only the first", () => {
    const rows = parsePacks({
      a: pack("OP14-EB04", "THE AZURE SEA'S SEVEN"),
      b: pack("OP15-EB04", "ADVENTURE ON KAMI'S ISLAND"),
    });

    expect(rows).toEqual([
      { set_id: "OP14", name: "THE AZURE SEA'S SEVEN" },
      { set_id: "EB04", name: null },
      { set_id: "OP15", name: "ADVENTURE ON KAMI'S ISLAND" },
    ]);
  });

  it("keeps a name when a later pack lists the same set without one", () => {
    const rows = parsePacks({
      a: pack("EB-04", "A Real Name"),
      b: pack("OP15-EB04", "Other"),
    });

    expect(rows.find((r) => r.set_id === "EB04")?.name).toBe("A Real Name");
  });

  it("skips packs without a label", () => {
    const rows = parsePacks({
      a: pack(null, "Promotion card"),
      b: {},
      c: pack("OP-01", "ROMANCE DAWN"),
    });

    expect(rows.map((r) => r.set_id)).toEqual(["OP01"]);
  });

  it("returns nothing for empty input", () => {
    expect(parsePacks({})).toEqual([]);
  });
});

describe("groupSets", () => {
  it("groups ids by set type, ordered by number", () => {
    const rows = ["OP10", "OP02", "ST10", "EB01", "PRB01", "ST02", "OP09"].map(
      (set_id) => ({ set_id, name: null }),
    );

    expect(groupSets(rows)).toEqual({
      mainSets: ["OP02", "OP09", "OP10"],
      extraBoosters: ["EB01"],
      starterDecks: ["ST02", "ST10"],
      premiumBoosters: ["PRB01"],
    });
  });

  it("returns empty lists for no rows", () => {
    expect(groupSets([])).toEqual({
      mainSets: [],
      extraBoosters: [],
      starterDecks: [],
      premiumBoosters: [],
    });
  });
});
