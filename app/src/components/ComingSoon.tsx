import { Ionicons, type IoniconsIconName } from '@react-native-vector-icons/ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { colors, fonts, radii, shadows, spacing, type } from '@/theme';

// A placeholder screen for tabs that aren't built yet (decision 0015: other
// tabs show "Coming soon"). It never describes features as if they exist.
export function ComingSoon({
  icon,
  title,
  description,
  children,
}: {
  icon: IoniconsIconName;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader />
      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.iconTile}>
            <Ionicons name={icon} size={28} color={colors.primary} />
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Coming soon</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, padding: spacing.xl, gap: spacing.lg, justifyContent: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
    boxShadow: shadows.card,
  },
  iconTile: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: colors.peachSoft,
    borderColor: colors.peachBorder,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.peachText },
  title: { ...type.headlineSm, color: colors.text, textAlign: 'center' },
  description: { ...type.bodyMd, color: colors.textSecondary, textAlign: 'center' },
});
