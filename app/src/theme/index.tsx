import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { StyleSheet, Text, useColorScheme, type TextProps } from 'react-native';

const palette = {
  light: {
    background: '#f8fafc',
    surface: '#ffffff',
    text: '#0f172a',
    mutedText: '#475569',
    border: '#64748b',
    subtleBorder: '#cbd5e1',
    primary: '#166534',
    onPrimary: '#ffffff',
    primarySoft: '#dcfce7',
    link: '#1d4ed8',
    danger: '#b91c1c',
    dangerSoft: '#fecaca',
    warning: '#92400e',
    warningSoft: '#fef3c7',
    imagePlaceholder: '#e2e8f0',
    backdrop: 'rgba(15,23,42,0.55)',
  },
  dark: {
    background: '#0f172a',
    surface: '#1e293b',
    text: '#f1f5f9',
    mutedText: '#cbd5e1',
    border: '#64748b',
    subtleBorder: '#334155',
    primary: '#22c55e',
    onPrimary: '#052e16',
    primarySoft: '#14532d',
    link: '#93c5fd',
    danger: '#f87171',
    dangerSoft: '#7f1d1d',
    warning: '#fde68a',
    warningSoft: '#78350f',
    imagePlaceholder: '#334155',
    backdrop: 'rgba(2,6,23,0.72)',
  },
} as const;

export type AppTheme = {
  mode: 'light' | 'dark';
  colors: (typeof palette)['light'] | (typeof palette)['dark'];
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number };
  radius: { sm: number; md: number; lg: number; pill: number };
  typography: { body: number; heading: number; title: number; display: number };
  layout: { contentMaxWidth: number; authMaxWidth: number };
};
export type ThemeMode = AppTheme['mode'];
type ThemeContextValue = AppTheme & { setMode: (mode: ThemeMode) => void };

function makeTheme(mode: AppTheme['mode']): AppTheme {
  return {
    mode,
    colors: palette[mode],
    spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 28 },
    radius: { sm: 8, md: 10, lg: 12, pill: 999 },
    typography: { body: 16, heading: 18, title: 24, display: 28 },
    layout: { contentMaxWidth: 560, authMaxWidth: 420 },
  };
}

const themes = { light: makeTheme('light'), dark: makeTheme('dark') } as const;
const ThemeContext = createContext<ThemeContextValue>({ ...themes.light, setMode: () => undefined });

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [modeOverride, setModeOverride] = useState<ThemeMode | null>(null);
  const mode = modeOverride ?? (systemScheme === 'dark' ? 'dark' : 'light');
  const theme = useMemo<ThemeContextValue>(
    () => ({ ...themes[mode], setMode: setModeOverride }),
    [mode],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function ThemedText({ style, ...props }: TextProps) {
  const theme = useTheme();
  return <Text {...props} style={[{ color: theme.colors.text }, style]} />;
}

export function useThemeStyles<T>(
  createStyles: (theme: AppTheme) => T,
): T {
  const theme = useTheme();
  return useMemo(() => createStyles(theme), [createStyles, theme]);
}

export function useAuthStyles() {
  return useThemeStyles((theme) =>
    StyleSheet.create({
      page: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: theme.spacing.lg,
        backgroundColor: theme.colors.background,
      },
      card: { width: '100%', maxWidth: theme.layout.authMaxWidth, gap: theme.spacing.md },
      title: {
        color: theme.colors.text,
        fontSize: theme.typography.display,
        fontWeight: '700',
        marginBottom: theme.spacing.sm,
      },
      input: {
        color: theme.colors.text,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.sm,
        minHeight: 48,
        paddingHorizontal: theme.spacing.md,
      },
      button: {
        backgroundColor: theme.colors.primary,
        minHeight: 48,
        borderRadius: theme.radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
      },
      buttonText: { color: theme.colors.onPrimary, fontWeight: '700' },
      link: {
        minHeight: 44,
        textAlign: 'center',
        paddingVertical: theme.spacing.md,
        color: theme.colors.link,
      },
      error: { color: theme.colors.danger },
      webPage: {
        flex: 1,
        minHeight: '100vh' as unknown as number,
        flexDirection: 'row',
        backgroundColor: theme.colors.background,
      },
      webPanel: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.xl,
        paddingVertical: 48,
        alignItems: 'center',
      },
      webForm: { width: '100%', maxWidth: 440, gap: theme.spacing.md },
      webBrandPanel: {
        flex: 1,
        minWidth: 320,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 48,
        backgroundColor: theme.colors.primarySoft,
      },
      webBrandTitle: {
        fontSize: 36,
        fontWeight: '700',
        textAlign: 'center',
        marginTop: theme.spacing.lg,
      },
      webBrandCopy: {
        maxWidth: 420,
        textAlign: 'center',
        color: theme.colors.mutedText,
        lineHeight: 25,
        marginTop: theme.spacing.sm,
      },
      webLogo: { width: 300, height: 110 },
      webTitle: { fontSize: 32, fontWeight: '700', marginBottom: theme.spacing.xs },
      webSubtitle: { color: theme.colors.mutedText, marginBottom: theme.spacing.sm },
      webInput: {
        color: theme.colors.text,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.sm,
        minHeight: 50,
        paddingHorizontal: theme.spacing.md,
        outlineStyle: 'none' as never,
      },
      webButton: {
        backgroundColor: theme.colors.primary,
        minHeight: 50,
        borderRadius: theme.radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: theme.spacing.xs,
      },
      webButtonText: { color: theme.colors.onPrimary, fontWeight: '700' },
      webLinks: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
      webDivider: { textAlign: 'center', color: theme.colors.mutedText, marginVertical: theme.spacing.xs },
      webRecoveryCard: {
        width: '100%',
        maxWidth: 480,
        padding: 36,
        gap: theme.spacing.md,
        borderRadius: 16,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
      },
      webRecoveryCopy: { color: theme.colors.mutedText, lineHeight: 23 },
      webRecoveryButton: {
        backgroundColor: theme.colors.primary,
        minHeight: 50,
        borderRadius: theme.radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
      },
      webMessage: { fontSize: theme.typography.heading, textAlign: 'center', color: theme.colors.text },
      webVerificationCard: {
        width: '100%',
        maxWidth: 520,
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: 40,
        borderRadius: 16,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.subtleBorder,
      },
      webVerificationButton: {
        backgroundColor: theme.colors.primary,
        minHeight: 48,
        borderRadius: theme.radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.xl,
      },
    }),
  );
}
