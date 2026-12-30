import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import CardImage from "../../components/CardImage";
import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useSettings } from "../../contexts/SettingsContext";
import { useGameData } from "../../contexts/GameDataContext";
import { useFilters } from "../../hooks/useFilters";
import { useCardQuantityActions } from "../../hooks/useCardQuantityActions";
import { getOwnedForSet } from "../../repositories/collection";
import { getCardsForSet } from "../../repositories/cards";
import {
  radius,
  spacing,
  typography,
  type ThemeColors,
} from "../../constants/theme";
import {
  buildCollectionCards,
  filterCollectionCards,
  isPlaysetComplete,
} from "../../utils/collectionCards";
import CardModal, { type CollectionCard } from "../../components/CardModal";
import FilterDrawer from "../../components/FilterDrawer";

export default function SetDetails() {
  const params = useLocalSearchParams<{ set_id: string }>();
  const set_id = params.set_id;
  const { showMissing, colors } = useSettings();
  const { getSetName } = useGameData();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { filters, setSearchName, toggle, toggleMissingPlayset } = useFilters();

  const [dbVersion, setDbVersion] = useState(0);
  const [selectedCard, setSelectedCard] = useState<CollectionCard | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const { masterCards, setStats } = useMemo(() => {
    const ownedData = getOwnedForSet(set_id);
    const masterData = getCardsForSet(set_id);
    const masterList = buildCollectionCards(masterData, ownedData);

    return {
      masterCards: masterList,
      setStats: {
        unique: masterList.filter((c) => c.owned).length,
        total: masterList.length,
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dbVersion is an intentional invalidation trigger
  }, [set_id, dbVersion]);

  const displayCards = filterCollectionCards(masterCards, filters, {
    showMissing,
  });

  const { handleIncrement, handleDecrement } = useCardQuantityActions(
    selectedCard,
    setSelectedCard,
    () => setDbVersion((v) => v + 1),
  );

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: `${set_id} - Set Details`,
          headerRight: () => (
            <TouchableOpacity
              onPress={() => setIsMenuOpen(true)}
              style={styles.headerIcon}
            >
              <Ionicons name="filter" size={24} color={colors.text} />
            </TouchableOpacity>
          ),
        }}
      />

      <View style={styles.headerBox}>
        <Text style={styles.title} numberOfLines={2}>
          {getSetName(set_id) ?? `${set_id} Collection`}
        </Text>
        <Text style={styles.statsText}>
          {setStats.unique} / {setStats.total} Unique Variants Collected
        </Text>
      </View>

      <FlashList
        data={displayCards}
        keyExtractor={(item) => item.id}
        numColumns={3}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        renderItem={({ item }) => {
          const isComplete = isPlaysetComplete(item);

          return (
            <TouchableOpacity
              style={styles.cardSlot}
              onPress={() => setSelectedCard(item)}
            >
              <CardImage
                cardId={item.id}
                fallbackUrl={item.imageUrl}
                recyclingKey={item.id}
                placeholder={
                  item.type === "Leader"
                    ? require("../../assets/images/leader-card-back.png")
                    : require("../../assets/images/card-back.png")
                }
                transition={200}
                style={[
                  styles.cardImage,
                  item.owned ? styles.imageOwned : styles.imageMissing,
                ]}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
              {item.owned && (
                <View style={styles.qtyBadge}>
                  <Text
                    style={[
                      styles.qtyText,
                      { color: isComplete ? colors.accent : colors.warning },
                    ]}
                  >
                    x{item.quantity}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No cards found matching these filters.
          </Text>
        }
      />

      <FilterDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        filters={filters}
        setSearchName={setSearchName}
        toggle={toggle}
        toggleMissingPlayset={toggleMissingPlayset}
      />

      <CardModal
        card={selectedCard}
        onClose={() => setSelectedCard(null)}
        onIncrement={handleIncrement}
        onDecrement={handleDecrement}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.bg, padding: spacing.sm },
    headerIcon: { paddingRight: spacing.sm },
    headerBox: { marginBottom: spacing.md, alignItems: "center" },
    title: {
      color: colors.text,
      fontSize: typography.sizes.xxl,
      fontWeight: "bold",
      textAlign: "center",
      paddingHorizontal: spacing.md,
    },
    statsText: {
      color: colors.textMuted,
      fontSize: typography.sizes.md,
      marginTop: spacing.xs,
    },
    cardSlot: {
      flex: 1,
      margin: spacing.xs,
      aspectRatio: 0.7,
      borderRadius: radius.sm,
      justifyContent: "center",
      alignItems: "center",
    },
    cardImage: { width: "100%", height: "100%", borderRadius: radius.sm },
    imageOwned: { opacity: 1 },
    imageMissing: { opacity: 0.2 },
    qtyBadge: {
      position: "absolute",
      bottom: spacing.xs,
      right: spacing.xs,
      backgroundColor: colors.overlayBadge,
      borderRadius: radius.sm,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    qtyText: { fontSize: typography.sizes.sm, fontWeight: "bold" },
    empty: { color: colors.textMuted, textAlign: "center", marginTop: 50 },
  });
