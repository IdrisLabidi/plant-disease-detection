import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { getConfiguredInferencer } from '@/inference';
import type { ModelName } from '@/inference/types';
import { ThemedText as Text, useThemeStyles } from '@/theme';

type ScanMode = 'auto' | 'server' | 'device';

export default function ScanScreen() {
  const { api } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<ScanMode>('server');
  const [model, setModel] = useState<ModelName>('resnet50');
  const [segment, setSegment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'camera' | 'gallery' | null>(null);
  const styles = useThemeStyles((current) => StyleSheet.create({
    page: { flex: 1, minHeight: '100vh' as unknown as number, alignItems: 'center', justifyContent: 'center', padding: current.spacing.xl, backgroundColor: current.colors.background },
    card: { width: '100%', maxWidth: 760, gap: current.spacing.md, padding: current.spacing.xl, borderRadius: current.radius.lg, borderWidth: 1, borderColor: current.colors.subtleBorder, backgroundColor: current.colors.surface },
    title: { fontSize: current.typography.display, fontWeight: '700', color: current.colors.text },
    tip: { color: current.colors.mutedText },
    label: { color: current.colors.text, fontWeight: '700', marginTop: current.spacing.xs },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: current.spacing.sm },
    chip: {
      minHeight: 44,
      borderWidth: 1,
      borderColor: current.colors.border,
      backgroundColor: current.colors.surface,
      borderRadius: current.radius.pill,
      paddingHorizontal: 14,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: current.colors.primarySoft, borderColor: current.colors.primary },
    button: {
      minHeight: 48,
      borderRadius: current.radius.sm,
      borderWidth: 1,
      borderColor: current.colors.border,
      backgroundColor: current.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: current.spacing.md,
    },
    segmentActive: { backgroundColor: current.colors.primarySoft },
    primary: {
      minHeight: 48,
      borderRadius: current.radius.sm,
      backgroundColor: current.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: current.spacing.md,
    },
    primaryText: { color: current.colors.onPrimary, fontWeight: '700' },
    error: { color: current.colors.danger },
    modalBackdrop: {
      flex: 1,
      backgroundColor: current.colors.backdrop,
      alignItems: 'center',
      justifyContent: 'center',
      padding: current.spacing.lg,
    },
    modalCard: {
      width: '100%',
      maxWidth: current.layout.authMaxWidth,
      backgroundColor: current.colors.surface,
      borderRadius: current.radius.lg,
      padding: current.spacing.lg,
      gap: current.spacing.md,
    },
    modalTitle: { fontSize: 20, fontWeight: '700', color: current.colors.text },
  }));

  const chooseMode = (next: ScanMode) => {
    setMode(next);
    if (next === 'device') setModel('mobilenet');
  };

  const prepareImage = async (uri: string, width: number, height: number) => {
    const resize =
      width >= height ? { width: Math.min(width, 1024) } : { height: Math.min(height, 1024) };
    const result = await ImageManipulator.manipulateAsync(uri, [{ resize }], {
      compress: 0.82,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return result.uri;
  };

  const runInference = async (uri: string, width: number, height: number) => {
    setLoading(true);
    setError(null);
    try {
      const preparedUri = await prepareImage(uri, width, height);
      const inferencer = getConfiguredInferencer(api, mode);
      const activeInferencer = await inferencer;
      const result = await activeInferencer.predict(preparedUri, { model, segment });
      router.push({
        pathname: '/scan/[id]',
        params: {
          id: result.scanId ?? `local-${Date.now()}`,
          imageUri: preparedUri,
          result: JSON.stringify(result),
        },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to analyze this image');
    } finally {
      setLoading(false);
    }
  };

  const openPicker = async (kind: 'camera' | 'gallery') => {
    setConsentVisible(false);
    setPendingAction(null);
    if (kind === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Camera permission is required. Enable it in system settings to take a photo.');
        return;
      }
      const selected = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: false,
      });
      if (!selected.canceled && selected.assets[0]) {
        const asset = selected.assets[0];
        await runInference(asset.uri, asset.width, asset.height);
      }
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(
        'Photo library permission is required. Enable it in system settings to choose a photo.',
      );
      return;
    }
    const selected = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });
    if (!selected.canceled && selected.assets[0]) {
      const asset = selected.assets[0];
      await runInference(asset.uri, asset.width, asset.height);
    }
  };

  const askConsent = (kind: 'camera' | 'gallery') => {
    setPendingAction(kind);
    setConsentVisible(true);
  };

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          Scan a leaf
        </Text>
        <Text style={styles.tip}>Use one leaf, good light, and fill the frame.</Text>
        <Text style={styles.label}>Engine mode</Text>
        <View style={styles.row}>
          {(['auto', 'server', 'device'] as const).map((value) => (
            <Pressable
              accessibilityRole="button"
              key={value}
              onPress={() => chooseMode(value)}
              style={[styles.chip, mode === value && styles.chipActive]}
            >
              <Text>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Model</Text>
        <View style={styles.row}>
          {(['resnet50', 'mobilenet'] as const).map((value) => (
            <Pressable
              accessibilityRole="button"
              key={value}
              onPress={() => setModel(value)}
              style={[styles.chip, model === value && styles.chipActive]}
            >
              <Text>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSegment((value) => !value)}
          style={[styles.button, segment && styles.segmentActive]}
        >
          <Text>{segment ? 'Segmentation on' : 'Run segmentation'}</Text>
        </Pressable>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {loading ? <ActivityIndicator accessibilityLabel="Analyzing image" /> : null}
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => askConsent('camera')}
          style={styles.primary}
        >
          <Text style={styles.primaryText}>Take photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => askConsent('gallery')}
          style={styles.button}
        >
          <Text>Choose from gallery</Text>
        </Pressable>
      </View>

      <Modal transparent visible={consentVisible} animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text accessibilityRole="header" style={styles.modalTitle}>
              Photo upload consent
            </Text>
            <Text style={styles.tip}>
              Photos may be uploaded and stored to provide inference and scan history. Choose server
              mode to upload, or use device mode when it is available.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void openPicker(pendingAction ?? 'gallery')}
              style={styles.primary}
            >
              <Text style={styles.primaryText}>Allow and continue</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConsentVisible(false)}
              style={styles.button}
            >
              <Text>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

