import {
  faArrowLeft,
  faArrowRight,
  faCamera,
  faCheck,
  faClockRotateLeft,
  faMicroscope,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ThemedText as Text, useTheme, useThemeStyles } from '@/theme';

const INTRO_STEPS = [
  {
    icon: faCamera,
    title: 'Scan a leaf',
    description: 'Take a photo or choose one from your gallery to get started.',
  },
  {
    icon: faMicroscope,
    title: 'Get helpful insights',
    description: 'See likely plant health issues and guidance for what to do next.',
  },
  {
    icon: faClockRotateLeft,
    title: 'Keep track of every scan',
    description: 'Find your past results together in your scan history.',
  },
] as const;

type IntroStep = 0 | 1 | 2;

export default function Index() {
  const { user, restoring } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const [step, setStep] = useState<IntroStep>(0);
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      page: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: theme.spacing.lg,
        backgroundColor: theme.colors.background,
      },
      navigation: {
        position: 'absolute',
        top: theme.spacing.lg,
        right: theme.spacing.lg,
        alignItems: 'flex-end',
      },
      navButton: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.sm,
      },
      navText: { color: theme.colors.mutedText, fontWeight: '700' },
      bottomNavigation: {
        position: 'absolute',
        bottom: theme.spacing.lg,
        left: theme.spacing.lg,
        right: theme.spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
      backArrowButton: {
        width: 56,
        height: 56,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primarySoft,
      },
      content: {
        width: '100%',
        maxWidth: 440,
        alignItems: 'center',
        gap: theme.spacing.md,
      },
      mark: {
        width: 84,
        height: 84,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primarySoft,
      },
      title: {
        color: theme.colors.text,
        fontSize: 30,
        lineHeight: 37,
        fontWeight: '800',
        textAlign: 'center',
        marginTop: theme.spacing.sm,
      },
      description: {
        color: theme.colors.mutedText,
        lineHeight: 23,
        textAlign: 'center',
        maxWidth: 360,
      },
      progress: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        marginTop: theme.spacing.sm,
      },
      dots: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs },
      dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: theme.colors.subtleBorder,
      },
      activeDot: {
        width: 20,
        backgroundColor: theme.colors.primary,
      },
      progressText: { color: theme.colors.mutedText, fontSize: 12, fontWeight: '600' },
      arrowButton: {
        width: 56,
        height: 56,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primary,
      },
    }),
  );

  if (restoring) return null;
  if (user) return <Redirect href="/(tabs)" />;

  const skip = () => router.replace('/(auth)/login');
  const continueIntro = () => {
    if (step === INTRO_STEPS.length - 1) {
      router.replace('/(auth)/register');
      return;
    }
    setStep(step === 0 ? 1 : 2);
  };
  const goBack = () => setStep(step === 2 ? 1 : 0);
  const currentStep = INTRO_STEPS[step];

  return (
    <View style={styles.page}>
      <View style={styles.navigation}>
        <Pressable accessibilityRole="button" onPress={skip} style={styles.navButton}>
          <Text style={styles.navText}>Skip intro</Text>
        </Pressable>
      </View>
      <View style={styles.content}>
        <View style={styles.mark}>
          <FontAwesomeIcon icon={currentStep.icon} size={38} color={theme.colors.primary} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          {currentStep.title}
        </Text>
        <Text style={styles.description}>{currentStep.description}</Text>
        <View style={styles.progress}>
          <View style={styles.dots}>
            {INTRO_STEPS.map((_, index) => (
              <View
                key={index}
                accessibilityLabel={`Step ${index + 1}${step === index ? ', current' : ''}`}
                style={[styles.dot, step === index && styles.activeDot]}
              />
            ))}
          </View>
          <Text style={styles.progressText}>
            {step + 1} of {INTRO_STEPS.length}
          </Text>
        </View>
      </View>
      <View style={styles.bottomNavigation}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityState={{ disabled: step === 0 }}
          disabled={step === 0}
          onPress={goBack}
          style={styles.backArrowButton}
        >
          <FontAwesomeIcon icon={faArrowLeft} size={20} color={theme.colors.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={step === INTRO_STEPS.length - 1 ? 'Get started' : 'Continue'}
          onPress={continueIntro}
          style={styles.arrowButton}
        >
          <FontAwesomeIcon
            icon={step === INTRO_STEPS.length - 1 ? faCheck : faArrowRight}
            size={20}
            color={theme.colors.onPrimary}
          />
        </Pressable>
      </View>
    </View>
  );
}
