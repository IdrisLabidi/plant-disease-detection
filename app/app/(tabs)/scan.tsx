import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { getConfiguredInferencer } from '@/inference';
import type { ModelName } from '@/inference/types';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

type ScanMode = 'server' | 'device';

export default function ScanScreen() {
  const { api } = useAuth();
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [isFocused, setIsFocused] = useState(true);
  const cameraRef = useRef<CameraView>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [mode, setMode] = useState<ScanMode>('server');
  const [model, setModel] = useState<ModelName>('resnet50');
  const [segment, setSegment] = useState(false);
  const [modelPickerVisible, setModelPickerVisible] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<{ uri: string; width: number; height: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);
  const [pendingAction, setPendingAction] = useState<'camera' | 'gallery' | null>(null);
  const [lastPhoto, setLastPhoto] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({ tabBarStyle: { display: 'none' } });
      setCameraReady(false);
      setIsFocused(true);
      return () => {
        navigation.setOptions({
          tabBarStyle: {
            height: 68,
            paddingTop: 8,
            paddingBottom: 8,
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.subtleBorder,
          },
        });
        setCameraReady(false);
        setIsFocused(false);
      };
    }, [navigation, theme.colors.subtleBorder, theme.colors.surface]),
  );
  const styles = useThemeStyles((theme) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#111' },
    camera: { flex: 1 },
    preview: { ...StyleSheet.absoluteFill, resizeMode: 'cover' },
    overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'space-between', padding: theme.spacing.md, paddingBottom: Math.max(theme.spacing.md, insets.bottom + theme.spacing.sm) },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.sm },
    topLeft: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
    closeButton: { width: 44, height: 44, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.62)' },
    closeText: { color: '#fff', fontSize: 24, lineHeight: 28 },
    topControls: { gap: theme.spacing.sm },
    sourceGroup: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4, borderRadius: theme.radius.pill, backgroundColor: 'rgba(0,0,0,0.62)' },
    chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: theme.radius.pill },
    chipActive: { backgroundColor: theme.colors.primary },
    chipText: { color: '#fff', fontWeight: '700' },
    modelButton: { minHeight: 40, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 14, borderRadius: theme.radius.pill, backgroundColor: 'rgba(0,0,0,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
    segment: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: theme.radius.pill, backgroundColor: 'rgba(0,0,0,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
    segmentActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    bottomBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: theme.spacing.sm },
    gallery: { width: 54, height: 54, borderRadius: theme.radius.sm, backgroundColor: 'rgba(0,0,0,0.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    thumbnail: { width: '100%', height: '100%' },
    galleryLabel: { color: '#fff', fontSize: 11, fontWeight: '700' },
    shutterOuter: { width: 76, height: 76, borderRadius: 40, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    shutterInner: { width: 60, height: 60, borderRadius: 32, backgroundColor: '#fff' },
    flip: { width: 54, alignItems: 'center', justifyContent: 'center' },
    flipText: { color: '#fff', fontSize: 12, fontWeight: '700' },
    messageWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl, gap: theme.spacing.md, backgroundColor: theme.colors.background },
    message: { color: theme.colors.text, textAlign: 'center' },
    title: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700', textAlign: 'center' },
    button: { minHeight: 48, paddingHorizontal: theme.spacing.lg, borderRadius: theme.radius.sm, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
    buttonText: { color: theme.colors.onPrimary, fontWeight: '700' },
    error: { position: 'absolute', top: 72, left: 16, right: 16, padding: 12, borderRadius: theme.radius.sm, color: '#fff', backgroundColor: 'rgba(150,30,30,0.88)', overflow: 'hidden' },
    modalBackdrop: { flex: 1, backgroundColor: theme.colors.backdrop, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
    modalCard: { width: '100%', maxWidth: theme.layout.authMaxWidth, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.md },
    modalTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '700' },
    modalText: { color: theme.colors.mutedText },
    cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    previewBottom: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md, paddingBottom: theme.spacing.sm },
    secondaryButton: { minHeight: 52, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill, backgroundColor: 'rgba(0,0,0,0.68)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
    analyzeButton: { minHeight: 52, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill, backgroundColor: theme.colors.primary },
    sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.backdrop },
    modelSheet: { padding: theme.spacing.lg, paddingBottom: theme.spacing.xl, borderTopLeftRadius: theme.radius.lg, borderTopRightRadius: theme.radius.lg, backgroundColor: theme.colors.surface, gap: theme.spacing.sm },
    modelOption: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.sm, backgroundColor: theme.colors.background },
    modelOptionActive: { borderWidth: 1, borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
    modelOptionCopy: { flex: 1, alignItems: 'flex-start' },
    modelOptionTitle: { color: theme.colors.text, fontSize: theme.typography.body, fontWeight: '700', textAlign: 'left' },
    modelOptionDescription: { color: theme.colors.mutedText, textAlign: 'left' },
    modelCheck: { color: theme.colors.primary, fontWeight: '700', marginLeft: theme.spacing.md },
  }));

  const prepareImage = async (uri: string, width: number, height: number) => {
    const resize = width >= height ? { width: Math.min(width, 1024) } : { height: Math.min(height, 1024) };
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
      const inferenceModel: ModelName = mode === 'device' ? 'mobilenet' : model;
      const inferencer = await getConfiguredInferencer(api, mode);
      const result = await inferencer.predict(preparedUri, { model: inferenceModel, segment });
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

  const capture = async () => {
    if (!cameraRef.current || !cameraReady || loading) return;
    setLoading(true);
    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (!photo) return;
      setLastPhoto(photo.uri);
      setPendingPhoto({ uri: photo.uri, width: photo.width, height: photo.height });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to take a photo');
    } finally {
      setLoading(false);
    }
  };

  const chooseFromGallery = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.getMediaLibraryPermissionsAsync();
      const access = permission.granted ? permission : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!access.granted) {
        setError('Photo library access is needed to choose a plant image.');
        return;
      }
      const selected = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: false });
      if (!selected.canceled && selected.assets[0]) {
        const photo = selected.assets[0];
        setLastPhoto(photo.uri);
        setPendingPhoto({ uri: photo.uri, width: photo.width, height: photo.height });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to open your photo library');
    }
  };

  const beginAction = (action: 'camera' | 'gallery') => {
    setPendingAction(action);
    setConsentVisible(true);
  };

  const continueAction = () => {
    const action = pendingAction;
    setConsentVisible(false);
    setPendingAction(null);
    if (action === 'camera') void capture();
    if (action === 'gallery') void chooseFromGallery();
  };

  const retake = () => {
    setPendingPhoto(null);
    setCameraReady(false);
    setError(null);
  };

  const closeScanner = () => router.navigate('/(tabs)/history');

  if (!cameraPermission) {
    return (
      <View style={styles.messageWrap}>
        <Pressable accessibilityRole="button" onPress={closeScanner} style={styles.button}>
          <Text style={styles.buttonText}>Close scanner</Text>
        </Pressable>
        <ActivityIndicator />
        <Text style={styles.message}>Preparing camera…</Text>
      </View>
    );
  }
  if (!pendingPhoto && !cameraPermission.granted) {
    return (
      <View style={styles.messageWrap}>
        <Text accessibilityRole="header" style={styles.title}>Camera access needed</Text>
        <Text style={styles.message}>Allow camera access to take a clear photo of a leaf. You can still choose an image from your gallery.</Text>
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => void requestCameraPermission()}>
          <Text style={styles.buttonText}>Allow camera</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => beginAction('gallery')}>
          <Text style={styles.buttonText}>Choose from gallery</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={closeScanner} style={styles.cancel}>
          <Text style={styles.message}>Close scanner</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {pendingPhoto ? (
        <Image accessibilityLabel="Photo ready to analyze" source={{ uri: pendingPhoto.uri }} style={styles.preview} />
      ) : (
        isFocused ? (
          <CameraView ref={cameraRef} style={styles.camera} facing="back" onCameraReady={() => setCameraReady(true)} />
        ) : <View style={styles.camera} />
      )}
      <View pointerEvents="box-none" style={styles.overlay}>
        <View style={styles.topControls}>
          <View style={styles.topBar}>
            <View style={styles.topLeft}>
              <Pressable accessibilityRole="button" accessibilityLabel="Close scanner and return to the app" onPress={closeScanner} style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
              {!pendingPhoto ? (
                <View accessibilityLabel="Inference source" style={styles.sourceGroup}>
                  {(['device', 'server'] as const).map((value) => (
                    <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: mode === value }} onPress={() => setMode(value)} style={[styles.chip, mode === value && styles.chipActive]}>
                      <Text style={styles.chipText}>{value === 'device' ? 'Device' : 'Server'}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : <View />}
            </View>
            {!pendingPhoto ? (
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: segment }} onPress={() => setSegment((value) => !value)} style={[styles.segment, segment && styles.segmentActive]}>
                <Text style={styles.chipText}>Segmentation {segment ? 'On' : 'Off'}</Text>
              </Pressable>
            ) : null}
          </View>
          {!pendingPhoto && mode === 'server' ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Choose server model" onPress={() => setModelPickerVisible(true)} style={styles.modelButton}>
              <Text style={styles.chipText}>Model · {model === 'resnet50' ? 'ResNet 50' : model === 'mobilenet' ? 'MobileNet' : model === 'convnext_plantvillage' ? 'ConvNeXt Studio' : 'ConvNeXt Field'}  ⌄</Text>
            </Pressable>
          ) : null}
        </View>

        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
        {pendingPhoto ? (
          <View style={styles.previewBottom}>
            <Pressable accessibilityRole="button" disabled={loading} onPress={retake} style={styles.secondaryButton}>
              <Text style={styles.chipText}>Retake</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={loading} onPress={() => void runInference(pendingPhoto.uri, pendingPhoto.width, pendingPhoto.height)} style={styles.analyzeButton}>
              {loading ? <ActivityIndicator color={theme.colors.onPrimary} /> : <Text style={styles.buttonText}>Analyze</Text>}
            </Pressable>
          </View>
        ) : (
          <View style={styles.bottomBar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose an image from your gallery" disabled={loading} onPress={() => beginAction('gallery')} style={styles.gallery}>
              {lastPhoto ? <Image source={{ uri: lastPhoto }} style={styles.thumbnail} /> : <Text style={styles.galleryLabel}>Gallery</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Take plant photo" disabled={loading || !cameraReady} onPress={() => beginAction('camera')} style={styles.shutterOuter}>
              {loading ? <ActivityIndicator /> : <View style={styles.shutterInner} />}
            </Pressable>
            <View style={styles.flip}><Text style={styles.flipText}>LEAF SCAN</Text></View>
          </View>
        )}
      </View>

      <Modal transparent visible={modelPickerVisible} animationType="slide" onRequestClose={() => setModelPickerVisible(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setModelPickerVisible(false)}>
          <View style={styles.modelSheet}>
            <Text accessibilityRole="header" style={styles.modalTitle}>Choose a server model</Text>
            {([
              ['resnet50', 'ResNet 50', 'General purpose model'],
              ['mobilenet', 'MobileNet', 'Lightweight model'],
              ['convnext_plantvillage', 'ConvNeXt · Studio', 'Clean, centered leaf photos'],
              ['convnext_plantdoc', 'ConvNeXt · Field', 'Outdoor photos and natural backgrounds'],
            ] as const).map(([value, label, description]) => (
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: model === value }} onPress={() => { setModel(value); setModelPickerVisible(false); }} style={[styles.modelOption, model === value && styles.modelOptionActive]}>
                <View style={styles.modelOptionCopy}>
                  <Text style={styles.modelOptionTitle}>{label}</Text>
                  <Text style={styles.modelOptionDescription}>{description}</Text>
                </View>
                {model === value ? <Text style={styles.modelCheck}>✓</Text> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal transparent visible={consentVisible} animationType="fade" onRequestClose={() => setConsentVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text accessibilityRole="header" style={styles.modalTitle}>Photo use</Text>
            <Text style={styles.modalText}>Your photo may be uploaded and saved in scan history when you use Server mode. Device mode analyzes it on this phone.</Text>
            <Pressable accessibilityRole="button" onPress={continueAction} style={styles.button}><Text style={styles.buttonText}>Continue</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => setConsentVisible(false)} style={styles.cancel}><Text style={styles.modalText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
