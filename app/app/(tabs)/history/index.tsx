import { faLeaf, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { useAuth } from '@/auth/AuthProvider';
import { historyItemSchema } from '@/inference/schemas';
import { getClassDisplayName } from '@/content/classNames';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

const historySchema = z.object({
  items: z.array(historyItemSchema),
  next_cursor: z.string().nullable(),
});

type HistoryItem = z.infer<typeof historyItemSchema>;

export default function HistoryScreen() {
  const { api } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: {
      flex: 1,
      padding: theme.spacing.lg,
      width: '100%',
      maxWidth: theme.layout.contentMaxWidth,
      alignSelf: 'center',
      backgroundColor: theme.colors.background,
    },
    header: { marginBottom: theme.spacing.lg },
    list: { gap: theme.spacing.sm, paddingBottom: theme.spacing.lg },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.subtleBorder,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface,
    },
    content: { flex: 1, gap: theme.spacing.xs, minHeight: 44, justifyContent: 'center' },
    thumbnail: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.imagePlaceholder,
    },
    name: { fontSize: theme.typography.heading, fontWeight: '700' },
    delete: {
      minWidth: 44,
      minHeight: 44,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.dangerSoft,
    },
    deleteText: { color: theme.colors.danger, fontWeight: '700' },
    error: { color: theme.colors.danger, marginBottom: theme.spacing.sm },
    empty: {
      alignItems: 'center',
      gap: theme.spacing.sm,
      padding: theme.spacing.lg,
      borderRadius: theme.radius.md,
      borderWidth: 1,
      borderColor: theme.colors.subtleBorder,
      backgroundColor: theme.colors.surface,
    },
    emptyTitle: { fontWeight: '800', fontSize: theme.typography.heading },
    emptyCopy: { color: theme.colors.mutedText, textAlign: 'center' },
    scanLink: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.primary,
    },
    scanLinkText: { color: theme.colors.onPrimary, fontWeight: '700' },
  }));

  const load = useCallback(
    async (nextCursor: string | null = null) => {
      if (nextCursor) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const query = nextCursor ? `?cursor=${encodeURIComponent(nextCursor)}` : '';
        const payload = historySchema.parse(await api.request<unknown>(`/scans${query}`));
        setItems((current) => (nextCursor ? [...current, ...payload.items] : payload.items));
        setCursor(payload.next_cursor);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Unable to load history');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [api],
  );

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const remove = async (id: string) => {
    try {
      await api.request(`/scans/${id}`, { method: 'DELETE' });
      setItems((current) => current.filter((item) => item.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete scan');
    }
  };

  const open = (item: HistoryItem) => {
    router.push({
      pathname: '/(tabs)/history/[id]',
      params: { id: item.id },
    });
  };

  return (
    <View style={styles.page}>
      <ScreenHeader
        eyebrow="Your activity"
        title="History"
        style={styles.header}
      />
      {loading ? <ActivityIndicator accessibilityLabel="Loading scan history" /> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <View style={styles.empty}>
          <FontAwesomeIcon icon={faLeaf} size={24} color={theme.colors.primary} />
          <Text style={styles.emptyTitle}>No scans yet</Text>
          <Text style={styles.emptyCopy}>Scan a leaf to see its results here.</Text>
          <Link href="/(tabs)/scan" asChild>
            <Pressable accessibilityRole="link" style={styles.scanLink}>
              <Text style={styles.scanLinkText}>Go to scan</Text>
            </Pressable>
          </Link>
        </View>
      ) : null}
      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        keyExtractor={(item) => item.id}
        onEndReached={() => {
          if (cursor && !loadingMore) void load(cursor);
        }}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => (
          <View style={styles.card}>
            {item.image_url ? (
              <Image accessibilityLabel="Scanned plant" resizeMode="cover" source={{ uri: item.image_url }} style={styles.thumbnail} />
            ) : (
              <View accessibilityLabel="Scan image unavailable" style={styles.thumbnail} />
            )}
            <Pressable accessibilityRole="button" onPress={() => open(item)} style={styles.content}>
              <Text style={styles.name}>{getClassDisplayName(item.top_class)}</Text>
              <Text>
                {Math.round(item.confidence * 100)}% confidence · {new Date(item.created_at).toLocaleString()}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete scan"
              onPress={() => void remove(item.id)}
              style={styles.delete}
            >
              <FontAwesomeIcon icon={faTrashCan} size={14} color={styles.deleteText.color} />
            </Pressable>
          </View>
        )}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator accessibilityLabel="Loading more scans" /> : undefined
        }
      />
    </View>
  );
}

