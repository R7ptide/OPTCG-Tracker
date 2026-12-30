import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { clearLegacySetCache, fetchSetRows } from "../constants/gameData";
import { getAllSets, upsertSets } from "../repositories/sets";
import { groupSets, type GameDataSets } from "../utils/sets";

type GameDataContextType = GameDataSets & {
  // The pack name when known ("Promos" for "P"), else null.
  getSetName: (setId: string) => string | null;
};

const GameDataContext = createContext<GameDataContextType | null>(null);

export const GameDataProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  // Read straight from the local table, so the sets are there on first render.
  const [rows, setRows] = useState(getAllSets);

  // Once per launch, quietly: pick up new sets and names. A failed or empty
  // response changes nothing, and GitHub is only asked on a first install
  // that has no sets stored yet.
  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      clearLegacySetCache();
      const fetched = await fetchSetRows(getAllSets().length === 0);
      if (cancelled || fetched.length === 0) return;
      if (upsertSets(fetched) > 0) setRows(getAllSets());
    };

    refresh().catch((error) => console.warn("Failed to refresh sets:", error));
    return () => {
      cancelled = true;
    };
  }, []);

  const sets = useMemo(() => groupSets(rows), [rows]);
  const names = useMemo(
    () => new Map(rows.map((row) => [row.set_id, row.name])),
    [rows],
  );

  const getSetName = useCallback(
    (setId: string) => names.get(setId) ?? (setId === "P" ? "Promos" : null),
    [names],
  );

  const value = useMemo(() => ({ ...sets, getSetName }), [sets, getSetName]);

  return (
    <GameDataContext.Provider value={value}>
      {children}
    </GameDataContext.Provider>
  );
};

export const useGameData = () => {
  const context = useContext(GameDataContext);
  if (!context)
    throw new Error("useGameData must be used within a GameDataProvider");
  return context;
};
