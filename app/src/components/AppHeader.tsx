import { Ionicons } from '@react-native-vector-icons/ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radii, shadows, spacing } from '@/theme';

// Decision 0015, shortcut 3: there is no verified emergency screen yet, so the
// button only explains that. It must NOT dial or show any phone number.
export function showEmergencyComingSoon() {
  Alert.alert(
    'Emergency help: coming soon',
    "Lawable can't connect you to emergency services yet. If you are in danger right now, please contact your local emergency services or someone you trust.",
  );
}

// The top bar used on every screen: ONE logo (the shield, ARCHITECTURE §10),
// the name, and the red Emergency Help button. `showBack` adds a back arrow
// for screens pushed on top of the tabs (like the Answer screen).
export function AppHeader({ showBack = false }: { showBack?: boolean }) {
  return (
    <View style={styles.bar}>
      <View style={styles.brand}>
        {showBack && (
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Go back">
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
        )}
        <Logo />
        <Text style={styles.name}>Lawable</Text>
        <Ionicons name="sparkles" size={15} color={colors.primaryGlow} />
      </View>

      <Pressable
        onPress={showEmergencyComingSoon}
        style={({ pressed }) => [styles.emergency, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Emergency help">
        <Ionicons name="call" size={14} color="#ffffff" />
        <Text style={styles.emergencyText}>Emergency Help</Text>
      </Pressable>
    </View>
  );
}

// The shield logo: a white shield on a blue gradient tile.
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <LinearGradient
      colors={['#2563eb', '#6366f1']}
      start={{ x: 0, y: 1 }}
      end={{ x: 1, y: 0 }}
      style={[styles.logo, { width: size, height: size, borderRadius: size * 0.375 }]}>
      <Ionicons name="shield" size={size * 0.56} color="#ffffff" />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  back: { marginRight: 4 },
  logo: { alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  name: { fontFamily: fonts.headingBold, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  emergency: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emergency,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    boxShadow: shadows.emergency,
  },
  emergencyText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: '#ffffff' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
