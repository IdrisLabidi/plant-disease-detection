import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  faCamera,
  faCircleCheck,
  faCloudArrowUp,
  faImages,
  faLeaf,
  faMicroscope,
  faMobileScreenButton,
  faSun,
  faWandMagicSparkles,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { getConfiguredInferencer } from '@/inference';
import {
  CONVNEXT_ENVIRONMENTS,
  isConvnextModel,
  type ConvnextVariant,
  type ModelFamily,
  type ModelName,
} from '@/inference/types';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

type ScanMode = 'auto' | 'server' | 'device';

export default function ScanScreen() {
  const { api } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const [mode, setMode] = useState<ScanMode>('server');
  const [model, setModel] = useState<ModelName>('resnet50');
  const [convnextVariant, setConvnextVariant] = useState<ConvnextVariant>('convnext_plantvillage');
  const [segment, setSegment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'camera' | 'gallery' | null>(null);
  const styles = useThemeStyles((current) =>
    StyleSheet.create({
      page: {
        flexGrow: 1,
        width: '100%',
        maxWidth: 1060,
        alignSelf: 'center',
        gap: current.spacing.lg,
      },
      hero: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: current.spacing.xl,
        padding: 30,
        borderRadius: 20,
        backgroundColor: current.colors.primarySoft,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
      },
      heroCopy: { flex: 1, minWidth: 280, gap: current.spacing.sm },
      eyebrow: {
        color: current.colors.primary,
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.3,
      },
      title: {
        fontSize: 34,
        lineHeight: 40,
        fontWeight: '800',
        color: current.colors.text,
        letterSpacing: -0.8,
      },
      tip: { color: current.colors.mutedText, lineHeight: 23, maxWidth: 520 },
      heroIcon: {
        width: 108,
        height: 108,
        borderRadius: 34,
        backgroundColor: current.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      },
      card: {
        width: '100%',
        gap: current.spacing.lg,
        padding: 26,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.surface,
      },
      cardHeading: {
        fontSize: current.typography.heading,
        fontWeight: '800',
        color: current.colors.text,
      },
      cardDescription: { color: current.colors.mutedText, marginTop: 4 },
      section: { gap: current.spacing.sm },
      label: { color: current.colors.text, fontWeight: '700', marginBottom: 2 },
      row: { flexDirection: 'row', flexWrap: 'wrap', gap: current.spacing.sm },
      chip: {
        minHeight: 42,
        borderWidth: 1,
        borderColor: current.colors.border,
        backgroundColor: current.colors.background,
        borderRadius: 12,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        justifyContent: 'center',
      },
      chipActive: {
        backgroundColor: current.colors.primarySoft,
        borderColor: current.colors.primary,
      },
      chipText: { color: current.colors.text, fontWeight: '600' },
      chipTextActive: { color: current.colors.primary, fontWeight: '800' },
      subSection: {
        borderRadius: 14,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
        backgroundColor: current.colors.background,
        padding: 14,
        gap: 10,
      },
      subHeader: { gap: 2 },
      subTitle: { color: current.colors.text, fontWeight: '700', fontSize: 14 },
      subHint: { color: current.colors.mutedText, fontSize: 12 },
      envRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
      envCard: {
        flex: 1,
        minWidth: 240,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: current.colors.border,
        backgroundColor: current.colors.surface,
        padding: 14,
        gap: 8,
      },
      envCardActive: {
        backgroundColor: current.colors.primarySoft,
        borderColor: current.colors.primary,
      },
      envTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
      },
      envBadge: {
        alignSelf: 'flex-start',
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 3,
        backgroundColor: current.colors.background,
        borderWidth: 1,
        borderColor: current.colors.subtleBorder,
      },
      envBadgeActive: {
        backgroundColor: current.colors.surface,
        borderColor: current.colors.primary,
      },
      envBadgeText: {
        color: current.colors.mutedText,
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.4,
      },
      envBadgeTextActive: { color: current.colors.primary },
      envTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
      envTitle: { color: current.colors.text, fontWeight: '700', fontSize: 15 },
      envTitleActive: { color: current.colors.primary, fontWeight: '800' },
      envDescription: { color: current.colors.mutedText, fontSize: 12.5, lineHeight: 18 },
      button: {
        minHeight: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: current.colors.border,
        backgroundColor: current.colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: current.spacing.md,
        flexDirection: 'row',
        gap: 10,
      },
      segmentActive: { backgroundColor: current.colors.primarySoft },
      primary: {
        minHeight: 48,
        borderRadius: 12,
        backgroundColor: current.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: current.spacing.md,
        flexDirection: 'row',
        gap: 10,
      },
      primaryText: { color: current.colors.onPrimary, fontWeight: '700' },
      error: { color: current.colors.danger },
      info: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        padding: 14,
        borderRadius: 12,
        backgroundColor: current.colors.background,
      },
      infoText: { flex: 1, color: current.colors.mutedText, lineHeight: 20, fontSize: 13 },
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
        borderRadius: 18,
        padding: current.spacing.lg,
        gap: current.spacing.md,
      },
      modalTitle: { fontSize: 20, fontWeight: '700', color: current.colors.text },
    }),
  );

  const chooseMode = (next: ScanMode) => {
    setMode(next);
    if (next === 'device') setModel('mobilenet');
  };

  const activeFamily: ModelFamily = isConvnextModel(model) ? 'convnext' : model;

  const chooseFamily = (family: ModelFamily) => {
    if (family !== 'mobilenet' && mode === 'device') setMode('server');
    if (family === 'convnext') {
      setModel(convnextVariant);
    } else {
      setModel(family);
    }
  };

  const chooseConvnextVariant = (variant: ConvnextVariant) => {
    if (mode === 'device') setMode('server');
    setConvnextVariant(variant);
    setModel(variant);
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
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.eyebrow}>YOUR PLANT HEALTH STUDIO</Text>
          <Text accessibilityRole="header" style={styles.title}>
            A clearer look at every leaf.
          </Text>
          <Text style={styles.tip}>
            Take or choose a photo to check for common plant diseases and keep your scans together.
          </Text>
        </View>
        <View style={styles.heroIcon}>
          <FontAwesomeIcon icon={faLeaf} size={46} color={theme.colors.primary} />
        </View>
      </View>

      <View style={styles.card}>
        <View>
          <Text style={styles.cardHeading}>Start a new scan</Text>
          <Text style={styles.cardDescription}>
            Choose how to analyze the photo, then select an image source.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Inference mode</Text>
          <View style={styles.row}>
            {(['auto', 'server', 'device'] as const).map((value) => (
              <Pressable
                accessibilityRole="button"
                key={value}
                onPress={() => chooseMode(value)}
                style={[styles.chip, mode === value && styles.chipActive]}
              >
                <FontAwesomeIcon
                  icon={value === 'device' ? faMobileScreenButton : faCloudArrowUp}
                  size={14}
                  color={mode === value ? theme.colors.primary : theme.colors.mutedText}
                />
                <Text style={mode === value ? styles.chipTextActive : styles.chipText}>
                  {value === 'auto' ? 'Auto' : value === 'server' ? 'Server' : 'On device'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Model</Text>
          <View style={styles.row}>
            {(['resnet50', 'mobilenet', 'convnext'] as const).map((value) => (
              <Pressable
                accessibilityRole="button"
                key={value}
                onPress={() => chooseFamily(value)}
                style={[styles.chip, activeFamily === value && styles.chipActive]}
              >
                <Text style={activeFamily === value ? styles.chipTextActive : styles.chipText}>
                  {value === 'resnet50'
                    ? 'ResNet 50'
                    : value === 'mobilenet'
                      ? 'MobileNet'
                      : 'ConvNeXt'}
                </Text>
              </Pressable>
            ))}
          </View>
          {activeFamily === 'convnext' ? (
            <View style={styles.subSection}>
              <View style={styles.subHeader}>
                <Text style={styles.subTitle}>Photo environment</Text>
                <Text style={styles.subHint}>
                  Pick the ConvNeXt specialist best suited to how your photo was captured.
                </Text>
              </View>
              <View style={styles.envRow}>
                {CONVNEXT_ENVIRONMENTS.map((option) => {
                  const selected = model === option.value;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      key={option.value}
                      onPress={() => chooseConvnextVariant(option.value)}
                      style={[styles.envCard, selected && styles.envCardActive]}
                    >
                      <View style={styles.envTopRow}>
                        <View style={[styles.envBadge, selected && styles.envBadgeActive]}>
                          <Text
                            style={[styles.envBadgeText, selected && styles.envBadgeTextActive]}
                          >
                            {option.badge}
                          </Text>
                        </View>
                        {selected ? (
                          <FontAwesomeIcon
                            icon={faCircleCheck}
                            size={16}
                            color={theme.colors.primary}
                          />
                        ) : null}
                      </View>
                      <View style={styles.envTitleRow}>
                        <FontAwesomeIcon
                          icon={option.value === 'convnext_plantvillage' ? faMicroscope : faSun}
                          size={14}
                          color={selected ? theme.colors.primary : theme.colors.mutedText}
                        />
                        <Text style={[styles.envTitle, selected && styles.envTitleActive]}>
                          {option.title}
                        </Text>
                      </View>
                      <Text style={styles.envDescription}>{option.description}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.info}>
          <FontAwesomeIcon icon={faWandMagicSparkles} size={15} color={theme.colors.primary} />
          <Text style={styles.infoText}>
            Good light and a clear view of one leaf help produce a more useful result. Device mode
            keeps analysis on your phone.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => setSegment((value) => !value)}
          style={[styles.button, segment && styles.segmentActive]}
        >
          <FontAwesomeIcon icon={faWandMagicSparkles} size={15} color={theme.colors.primary} />
          <Text style={styles.chipText}>
            {segment ? 'Lesion segmentation on' : 'Add lesion segmentation'}
          </Text>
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
          <FontAwesomeIcon icon={faCamera} size={16} color={theme.colors.onPrimary} />
          <Text style={styles.primaryText}>Take a photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => askConsent('gallery')}
          style={styles.button}
        >
          <FontAwesomeIcon icon={faImages} size={16} color={theme.colors.primary} />
          <Text style={styles.chipText}>Choose from gallery</Text>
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
    </ScrollView>
  );
}
