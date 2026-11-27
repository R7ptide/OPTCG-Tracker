import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  GITHUB_PACKS_URL,
  SERVER_TIMEOUT_MS,
  USE_FALLBACK,
  serverUrls,
} from "./server";
import { parsePacks, type PacksJson } from "../utils/sets";
import { type SetRow } from "../database";

// The old network-fed set cache, replaced by the local `sets` table.
const LEGACY_GAME_DATA_CACHE_KEY = "@game_data_sets";

export const clearLegacySetCache = (): Promise<void> =>
  AsyncStorage.removeItem(LEGACY_GAME_DATA_CACHE_KEY).catch(() => {});

const fetchPacks = async (url: string): Promise<PacksJson> => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
};

const loadSetRows = async (url: string): Promise<SetRow[]> => {
  const rows = parsePacks(await fetchPacks(url));
  // A 200 with no usable labels is a bad response, not "no sets": treating it
  // as a failure keeps it from ever reaching the database.
  if (rows.length === 0) throw new Error(`No sets found in ${url}`);
  return rows;
};

// Fetches the sets and their names from the server. GitHub is only tried when
// asked to (a first install with no sets stored yet). Any failure returns
// [], so the caller keeps whatever is already stored.
export const fetchSetRows = async (
  allowGithubFallback: boolean,
): Promise<SetRow[]> => {
  try {
    return await loadSetRows(serverUrls.packs);
  } catch (error) {
    console.warn("Failed to load sets from server:", error);
  }

  if (!allowGithubFallback || !USE_FALLBACK) return [];

  try {
    return await loadSetRows(GITHUB_PACKS_URL);
  } catch (error) {
    console.warn("Failed to load sets from GitHub:", error);
    return [];
  }
};

export type FilterKey = "colors" | "types" | "rarities";

export type FilterGroup = {
  key: FilterKey;
  label: string;
  options: readonly string[];
};

export const FILTER_GROUPS: readonly FilterGroup[] = [
  {
    key: "colors",
    label: "Color",
    options: ["Red", "Green", "Blue", "Purple", "Black", "Yellow"],
  },
  {
    key: "types",
    label: "Card Type",
    options: ["Leader", "Character", "Event", "Stage"],
  },
  {
    key: "rarities",
    label: "Rarity",
    options: ["C", "UC", "R", "SR", "SEC", "L", "SP", "TR"],
  },
];

export const RARITY_MAP: Record<string, string> = {
  C: "Common",
  UC: "Uncommon",
  R: "Rare",
  SR: "SuperRare",
  SEC: "SecretRare",
  L: "Leader",
  SP: "Special",
  TR: "TreasureRare",
};
