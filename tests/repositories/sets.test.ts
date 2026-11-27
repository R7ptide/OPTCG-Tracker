import { initDB } from "../../database";
import db from "../../database";
import { getAllSets, upsertSets } from "../../repositories/sets";

beforeAll(() => {
  initDB();
});

beforeEach(() => {
  db.execSync("DELETE FROM sets;");
});

const names = () =>
  Object.fromEntries(getAllSets().map((row) => [row.set_id, row.name]));

describe("upsertSets", () => {
  it("inserts new sets and reports how many it wrote", () => {
    const written = upsertSets([
      { set_id: "OP01", name: "ROMANCE DAWN" },
      { set_id: "EB04", name: null },
    ]);

    expect(written).toBe(2);
    expect(names()).toEqual({ OP01: "ROMANCE DAWN", EB04: null });
  });

  it("writes nothing when nothing changed", () => {
    upsertSets([{ set_id: "OP01", name: "ROMANCE DAWN" }]);

    expect(upsertSets([{ set_id: "OP01", name: "ROMANCE DAWN" }])).toBe(0);
  });

  it("updates a changed name", () => {
    upsertSets([{ set_id: "OP01", name: "Old" }]);

    expect(upsertSets([{ set_id: "OP01", name: "New" }])).toBe(1);
    expect(names().OP01).toBe("New");
  });

  it("fills in a name for a set that had none", () => {
    upsertSets([{ set_id: "OP01", name: null }]);
    upsertSets([{ set_id: "OP01", name: "ROMANCE DAWN" }]);

    expect(names().OP01).toBe("ROMANCE DAWN");
  });

  it("never blanks a stored name with a null", () => {
    upsertSets([{ set_id: "OP01", name: "ROMANCE DAWN" }]);

    expect(upsertSets([{ set_id: "OP01", name: null }])).toBe(0);
    expect(names().OP01).toBe("ROMANCE DAWN");
  });

  it("never deletes sets missing from a later response", () => {
    upsertSets([
      { set_id: "OP01", name: "A" },
      { set_id: "OP02", name: "B" },
    ]);
    upsertSets([{ set_id: "OP01", name: "A" }]);

    expect(Object.keys(names()).sort()).toEqual(["OP01", "OP02"]);
  });
});
