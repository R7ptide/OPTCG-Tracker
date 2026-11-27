import * as SQLite from "expo-sqlite";

const db = SQLite.openDatabaseSync("OPTracker.db");

export type CardRow = {
  id: string;
  name: string | null;
  color: string | null;
  type: string | null;
  cost: number | null;
  power: number | null;
  attribute: string | null;
  rarity: string | null;
  image_url: string | null;
  set_id: string | null;
  traits: string | null;
  counter: number | null;
  pack_id: string | null;
  // "" means the pack was synced and the card has no text; null means the
  // text was never synced (or its pack failed) so the stored value is kept.
  effect: string | null;
  trigger_text: string | null;
  block_number: number | null;
};

export type SetRow = {
  set_id: string;
  // Pack title from packs.json; null when no pack names this set.
  name: string | null;
};

export type CollectionRow = {
  card_id: string;
  quantity: number;
  is_staple: number;
};

export type TournamentRow = {
  id: number;
  title: string;
  format: string;
  leader_id: string | null;
  placement: number | null;
  event_date: string;
  created_at: string;
};

export type DeckRow = {
  id: number;
  name: string;
  leader_id: string | null;
  created_at: string;
  updated_at: string;
};

export type DeckCardRow = {
  deck_id: number;
  card_id: string;
  quantity: number;
};

export type MatchResult = "W" | "L" | "BYE";

export type MatchRow = {
  id: number;
  tournament_id: number;
  opponent_leader_id: string | null;
  result: MatchResult;
  dice_roll: number | null;
  went_first: number | null;
  comment: string | null;
  created_at: string;
};

type Migration = (db: SQLite.SQLiteDatabase) => void;

const hasColumn = (
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
): boolean => {
  const columns = db.getAllSync<{ name: string }>(
    `PRAGMA table_info(${table})`,
  );
  return columns.some((c) => c.name === column);
};

const MIGRATIONS: Migration[] = [
  (db) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS cards (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT,
        color TEXT,
        type TEXT,
        cost INTEGER,
        power INTEGER,
        attribute TEXT,
        rarity TEXT,
        image_url TEXT,
        set_id TEXT
      );

      CREATE TABLE IF NOT EXISTS collection (
        card_id TEXT PRIMARY KEY NOT NULL,
        quantity INTEGER DEFAULT 1,
        is_staple BOOLEAN DEFAULT 0,
        FOREIGN KEY (card_id) REFERENCES cards (id)
      );
    `);
  },
  (db) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT
      );
    `);
  },
  (db) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS tournaments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        leader_id TEXT,
        placement INTEGER,
        event_date TEXT NOT NULL DEFAULT CURRENT_DATE,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tournament_id INTEGER NOT NULL,
        opponent_leader_id TEXT,
        result TEXT CHECK (result IN ('W','L','BYE')) NOT NULL,
        went_first BOOLEAN,
        comment TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
      );
    `);
  },
  (db) => {
    if (!hasColumn(db, "tournaments", "format")) {
      db.execSync(
        `ALTER TABLE tournaments ADD COLUMN format TEXT NOT NULL DEFAULT 'Legacy';`,
      );
    }

    if (!hasColumn(db, "matches", "dice_roll")) {
      db.execSync(`ALTER TABLE matches ADD COLUMN dice_roll INTEGER;`);
    }
  },
  (db) => {
    db.execSync(`
      CREATE INDEX IF NOT EXISTS idx_cards_set_id ON cards (set_id);
      CREATE INDEX IF NOT EXISTS idx_matches_tournament_id ON matches (tournament_id);
    `);
  },
  (db) => {
    if (!hasColumn(db, "cards", "traits")) {
      db.execSync(`ALTER TABLE cards ADD COLUMN traits TEXT;`);
    }
  },
  (db) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS decks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        leader_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS deck_cards (
        deck_id INTEGER NOT NULL,
        card_id TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (deck_id, card_id),
        FOREIGN KEY (deck_id) REFERENCES decks (id) ON DELETE CASCADE,
        FOREIGN KEY (card_id) REFERENCES cards (id)
      );

      CREATE INDEX IF NOT EXISTS idx_deck_cards_deck_id ON deck_cards (deck_id);
    `);
  },
  (db) => {
    if (!hasColumn(db, "cards", "counter")) {
      db.execSync(`ALTER TABLE cards ADD COLUMN counter INTEGER;`);
    }
  },
  (db) => {
    for (const [column, type] of [
      ["pack_id", "TEXT"],
      ["effect", "TEXT"],
      ["trigger_text", "TEXT"],
      ["block_number", "INTEGER"],
    ] as const) {
      if (!hasColumn(db, "cards", column)) {
        db.execSync(`ALTER TABLE cards ADD COLUMN ${column} ${type};`);
      }
    }
    // Existing installs have no effect text yet. Dropping the stored commit
    // makes the next launch offer a sync that fills it in.
    db.execSync(`DELETE FROM settings WHERE key = 'cardsCommit';`);
  },
  (db) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS sets (
        set_id TEXT PRIMARY KEY NOT NULL,
        name TEXT
      );

      -- Existing installs already hold their cards, so seed the set list from
      -- them and the sets show up immediately; names arrive on the next refresh.
      INSERT OR IGNORE INTO sets (set_id)
      SELECT DISTINCT set_id FROM cards
      WHERE set_id GLOB 'OP[0-9]*' OR set_id GLOB 'EB[0-9]*'
         OR set_id GLOB 'ST[0-9]*' OR set_id GLOB 'PRB[0-9]*';
    `);
  },
];

export const initDB = (): void => {
  db.execSync("PRAGMA foreign_keys = ON;");

  const row = db.getFirstSync<{ user_version: number }>("PRAGMA user_version");
  const version = row?.user_version ?? 0;

  console.log(`[Database] Current PRAGMA user_version: ${version}`);

  for (let i = version; i < MIGRATIONS.length; i++) {
    console.log(`[Database] Applying migration ${i}...`);
    db.withTransactionSync(() => MIGRATIONS[i](db));
  }

  if (version < MIGRATIONS.length) {
    db.execSync(`PRAGMA user_version = ${MIGRATIONS.length}`);
    console.log(
      `[Database] Updated PRAGMA user_version to: ${MIGRATIONS.length}`,
    );
  }
};

export default db;
