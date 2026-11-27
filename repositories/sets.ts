import db, { type SetRow } from "../database";

export const getAllSets = (): SetRow[] =>
  db.getAllSync<SetRow>("SELECT set_id, name FROM sets");

// Adds new sets and fills in names, writing only what changed. A null name
// never blanks a name already stored, and nothing is ever deleted, so a bad
// response can't shrink the list. Returns how many rows were written.
export const upsertSets = (rows: SetRow[]): number => {
  const existing = new Map(getAllSets().map((row) => [row.set_id, row.name]));
  const changed = rows.filter((row) => {
    if (!existing.has(row.set_id)) return true;
    return row.name !== null && row.name !== existing.get(row.set_id);
  });
  if (changed.length === 0) return 0;

  db.withTransactionSync(() => {
    const stmt = db.prepareSync(`
      INSERT INTO sets (set_id, name) VALUES (?, ?)
      ON CONFLICT(set_id) DO UPDATE SET name = COALESCE(excluded.name, sets.name)
    `);
    try {
      for (const row of changed) stmt.executeSync([row.set_id, row.name]);
    } finally {
      stmt.finalizeSync();
    }
  });
  return changed.length;
};
