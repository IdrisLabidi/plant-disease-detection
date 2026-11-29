import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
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
const ThemeContext = createContext<AppTheme>(themes.light);

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const theme = useMemo(() => themes[systemScheme === 'dark' ? 'dark' : 'light'], [systemScheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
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
    }),
  );
}
