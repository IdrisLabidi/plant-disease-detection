import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState, useEffect, useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { getScanChatContext } from '@/chat/scanChatContext';
import { getAdvice } from '@/content/advice';
import { AdviceSection } from '@/components/AdviceSection';
import { getClassDisplayName } from '@/content/classNames';
import { useAuth } from '@/auth/AuthProvider';
import { historyItemSchema } from '@/inference/schemas';
import { formatModelLabel, MODEL_NAMES, type ScanResult } from '@/inference/types';
import { ThemedText as Text, useThemeStyles } from '@/theme';

const deviceResultSchema = z.object({
  source: z.literal('device'),
  modelName: z.enum(MODEL_NAMES),
  modelVersion: z.string(),
  top3: z.array(z.object({ className: z.string(), probability: z.number() })),
  unsure: z.boolean(),
  lesionAreaFrac: z.number().nullable(),
  maskUri: z.string().nullable(),
  latencyMs: z.number(),
});

export default function ScanResultScreen(props : {isHistory?: boolean}) {
  const router = useRouter();
  const { api } = useAuth();
  const params = useLocalSearchParams<{ id: string; result?: string; imageUri?: string }>();
  const [showMask, setShowMask] = useState(true);
  const [serverResultState, setServerResultState] = useState<{
    id: string;
    result: z.infer<typeof historyItemSchema>;
  } | null>(null);
  const styles = useThemeStyles((theme) => StyleSheet.create({
    page: { alignItems: 'center', padding: theme.spacing.xl, minHeight: '100vh' as unknown as number, backgroundColor: theme.colors.background },
    card: { width: '100%', maxWidth: 960, gap: theme.spacing.md, padding: theme.spacing.xl, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: theme.colors.subtleBorder, backgroundColor: theme.colors.surface },
    title: { fontSize: theme.typography.display, fontWeight: '700' },
    imageWrap: {
      width: '100%',
      height: 280,
      borderRadius: theme.radius.md,
      overflow: 'hidden',
      backgroundColor: theme.colors.imagePlaceholder,
      position: 'relative',
    },
    image: { width: '100%', height: '100%', resizeMode: 'cover' },
    maskOverlay: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', resizeMode: 'cover', opacity: 0.45 },
    unsure: { backgroundColor: theme.colors.warningSoft, borderRadius: theme.radius.sm, padding: theme.spacing.md, gap: theme.spacing.xs },
    unsureTitle: { fontWeight: '700', color: theme.colors.warning },
    prediction: { gap: theme.spacing.xs },
    predictionLabel: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm },
    predictionName: { flex: 1, fontWeight: '700' },
    bar: { height: 10, borderRadius: theme.radius.sm, backgroundColor: theme.colors.imagePlaceholder, overflow: 'hidden' },
    barFill: { height: '100%', backgroundColor: theme.colors.primary },
    meta: { color: theme.colors.mutedText },
    disclaimer: { fontWeight: '700', color: theme.colors.danger },
    button: { minHeight: 48, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' },
    primary: { minHeight: 48, borderRadius: theme.radius.sm, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
    primaryText: { color: theme.colors.onPrimary, fontWeight: '700' },
    chatButton: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    chatButtonText: { color: theme.colors.primary, fontSize: 13, fontWeight: '700' },
  }));
  const serverResult = serverResultState?.id === params.id ? serverResultState.result : null;
  const localResult = useMemo(() => {
    if (!params.id?.startsWith('local-') || !params.result) return null;
    try {
      const scan: ScanResult = deviceResultSchema.parse(JSON.parse(params.result));
      return historyItemSchema.parse({
        id: params.id,
        client_id: null,
        created_at: new Date().toISOString(),
        source: scan.source,
        model_name: scan.modelName,
        model_version: scan.modelVersion,
        top_class: scan.top3[0]?.className ?? 'Unknown',
        confidence: scan.top3[0]?.probability ?? 0,
        top3: scan.top3.map(({ className, probability }) => ({
          class_name: className,
          probability,
        })),
        unsure: scan.unsure,
        lesion_area_frac: scan.lesionAreaFrac,
        mask_url: scan.maskUri,
        image_url: params.imageUri ?? null,
        latency_ms: scan.latencyMs,
        notes: null,
      });
    } catch (error) {
      console.error('Failed to read on-device scan result:', error);
      return null;
    }
  }, [params.id, params.result, params.imageUri]);
  const result = localResult ?? serverResult;
  
  const load = useCallback(
    async (id: string) => {
      const response = await api.request(`/scans/${id}`);
      return response;
    },
    [api],
  ); 

  useEffect(() => {
    if (!params.id || params.id.startsWith('local-')) return;
    if (params.id) {
      void load(params.id).then((response) => {
        const result = historyItemSchema.parse(response);
        setServerResultState({ id: params.id, result });
      }).catch((error) => {
        console.error('Failed to load scan result:', error);
      });
    }
  }, [params.id, load]);


  if (!result) {
    return (
      <View style={styles.page}>
        <Text accessibilityRole="header" style={styles.title}>
          Result unavailable
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.button}>
          <Text>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const predictedClass = result.top3[0]?.class_name ?? result.top_class;
  const advice = getAdvice(predictedClass, result.unsure);
  const chatContext = getScanChatContext(predictedClass, result.unsure);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          Scan result
        </Text>
        {result.image_url ? (
          <View style={styles.imageWrap}>
            <Image
              accessibilityLabel="Analyzed plant image"
              source={{ uri: result.image_url }}
              style={styles.image}
            />
            {result.mask_url && showMask ? (
              <Image
                accessibilityLabel="Lesion mask overlay"
                source={{ uri: result.mask_url }}
                style={styles.maskOverlay}
              />
            ) : null}
          </View>
        ) : null}
        {result.unsure ? (
          <View style={styles.unsure}>
            <Text style={styles.unsureTitle}>Not sure, please retake the photo</Text>
            <Text>Use better light and frame one clear leaf.</Text>
          </View>
        ) : null}
        {result.top3.map((item, index) => (
          <View key={item.class_name} style={styles.prediction}>
            <View style={styles.predictionLabel}>
              <Text style={styles.predictionName}>
                {index + 1}. {getClassDisplayName(item.class_name)}
              </Text>
              <Text>{Math.round(item.probability * 100)}%</Text>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.round(item.probability * 100)}%` }]} />
            </View>
          </View>
        ))}
        {result.lesion_area_frac !== null ? (
          <Text>Estimated lesion area: {Math.round(result.lesion_area_frac * 100)}%</Text>
        ) : null}
        {result.mask_url ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowMask((value) => !value)}
            style={styles.button}
          >
            <Text>{showMask ? 'Hide mask overlay' : 'Show mask overlay'}</Text>
          </Pressable>
        ) : null}
        <AdviceSection advice={advice} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ask the agronomy assistant about this scan"
          onPress={() =>
            router.push({
              pathname: '/(tabs)/new-chat',
              params: {
                ...chatContext,
                scanId: result.id,
              },
            })
          }
          style={({ pressed }) => [styles.chatButton, pressed && { opacity: 0.75 }]}
        >
          <Text style={styles.chatButtonText}>Ask AI about this scan</Text>
        </Pressable>
        <Text style={styles.meta}>
          Engine: {result.source} • Model: {formatModelLabel(result.model_name)} • Version: {result.model_version} • Latency: {result.latency_ms ?? 0} ms
        </Text>
        <Text style={styles.disclaimer}>
          This app does not replace an agronomist or professional diagnosis.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)/history')}
          style={styles.button}
        >
          <Text>View history</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/(tabs)/scan')}
          style={styles.primary}
        >
          <Text style={styles.primaryText}>Scan another leaf</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

