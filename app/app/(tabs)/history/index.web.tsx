import { useRouter } from 'expo-router';
import {
  faArrowUpRightFromSquare,
  faCircleExclamation,
  faLeaf,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { useAuth } from '@/auth/AuthProvider';
import { historyItemSchema } from '@/inference/schemas';
import { formatModelLabel } from '@/inference/types';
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
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      page: { flex: 1, width: '100%', maxWidth: 1060, alignSelf: 'center', gap: theme.spacing.lg, backgroundColor: theme.colors.background },
      headingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.md,
      },
      title: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
      subtitle: { color: theme.colors.mutedText, marginTop: 5 },
      count: {
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.primarySoft,
        paddingHorizontal: 12,
        paddingVertical: 7,
        color: theme.colors.primary,
        fontWeight: '700',
        fontSize: 12,
      },
      list: { gap: theme.spacing.sm, paddingBottom: theme.spacing.lg },
      card: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        borderRadius: 16,
        backgroundColor: theme.colors.surface,
      },
      leafMark: {
        width: 48,
        height: 48,
        borderRadius: 15,
        backgroundColor: theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      },
      content: { flex: 1, minWidth: 0, gap: 5, minHeight: 44, justifyContent: 'center' },
      name: { fontSize: 16, fontWeight: '800' },
      details: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
      badge: {
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.background,
        paddingHorizontal: 8,
        paddingVertical: 4,
        color: theme.colors.mutedText,
        fontSize: 11,
        fontWeight: '700',
      },
      meta: { color: theme.colors.mutedText, fontSize: 12 },
      actions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
      open: {
        width: 38,
        height: 38,
        borderRadius: 11,
        backgroundColor: theme.colors.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
      },
      delete: {
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.dangerSoft,
      },
      error: { color: theme.colors.danger, marginBottom: theme.spacing.sm },
      empty: {
        padding: 30,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
        alignItems: 'center',
        gap: theme.spacing.sm,
        backgroundColor: theme.colors.surface,
      },
      emptyTitle: { fontWeight: '800', fontSize: 17 },
      emptyCopy: { color: theme.colors.mutedText, textAlign: 'center' },
    }),
  );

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
      pathname: '/scan/[id]',
      params: { id: item.id },
    });
  };

  return (
    <View style={styles.page}>
      <View style={styles.headingRow}>
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            Scan history
          </Text>
          <Text style={styles.subtitle}>Your recent plant checks in one place.</Text>
        </View>
        {!loading ? (
          <Text style={styles.count}>
            {items.length} {items.length === 1 ? 'SCAN' : 'SCANS'}
          </Text>
        ) : null}
      </View>
      {loading ? <ActivityIndicator accessibilityLabel="Loading scan history" /> : null}
      {error ? (
        <View style={styles.details}>
          <FontAwesomeIcon icon={faCircleExclamation} color={theme.colors.danger} />
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        </View>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <View style={styles.empty}>
          <FontAwesomeIcon icon={faLeaf} size={24} color={theme.colors.primary} />
          <Text style={styles.emptyTitle}>Your history starts with a scan</Text>
          <Text style={styles.emptyCopy}>
            When you analyze a leaf, the result will appear here.
          </Text>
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
            <View style={styles.leafMark}>
              <FontAwesomeIcon icon={faLeaf} size={18} color={theme.colors.primary} />
            </View>
            <Pressable accessibilityRole="button" onPress={() => open(item)} style={styles.content}>
              <Text numberOfLines={1} style={styles.name}>
                {item.top_class.replaceAll('___', ' · ').replaceAll('_', ' ')}
              </Text>
              <View style={styles.details}>
                <Text style={styles.badge}>{Math.round(item.confidence * 100)}% confidence</Text>
                <Text style={styles.meta}>
                  {item.source === 'server' ? 'Server' : 'On device'} · {formatModelLabel(item.model_name)}
                </Text>
                <Text style={styles.meta}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
            </Pressable>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open scan"
                onPress={() => open(item)}
                style={styles.open}
              >
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  size={14}
                  color={theme.colors.primary}
                />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete scan"
                onPress={() => void remove(item.id)}
                style={styles.delete}
              >
                <FontAwesomeIcon icon={faTrashCan} size={14} color={theme.colors.danger} />
              </Pressable>
            </View>
          </View>
        )}
        ListFooterComponent={
          loadingMore ? <ActivityIndicator accessibilityLabel="Loading more scans" /> : undefined
        }
      />
    </View>
  );
}
