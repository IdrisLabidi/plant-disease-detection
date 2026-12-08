import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText as Text, useThemeStyles } from '@/theme';

type ScreenHeaderProps = {
  title: string;
  eyebrow?: string;
  align?: 'left' | 'center';
  style?: StyleProp<ViewStyle>;
};

export function ScreenHeader({
  title,
  eyebrow,
  align = 'left',
  style,
}: ScreenHeaderProps) {
  const styles = useThemeStyles((theme) =>
    StyleSheet.create({
      container: { gap: theme.spacing.xs },
      centered: { alignItems: 'center' },
      eyebrow: {
        color: theme.colors.primary,
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        textAlign: align,
      },
      title: {
        color: theme.colors.text,
        fontSize: 30,
        lineHeight: 36,
        fontWeight: '800',
        letterSpacing: -0.6,
        textAlign: align,
      },
    }),
  );

  return (
    <View style={[styles.container, align === 'center' && styles.centered, style]}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </View>
  );
}
