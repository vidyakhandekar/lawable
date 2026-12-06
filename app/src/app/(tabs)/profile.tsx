import { Ionicons } from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { ComingSoon } from '@/components/ComingSoon';
import { colors, fonts } from '@/theme';

// Profile: login and settings come after the demo slice.
// It also holds a small link to the Phase 1 server check, which is handy when
// testing on the phone (is the laptop server reachable?).
export default function ProfileScreen() {
  return (
    <ComingSoon
      icon="person-outline"
      title="Profile"
      description="Signing in and your settings will come later. You can use Lawable without an account.">
      <Pressable
        onPress={() => router.push('/setup-check')}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
        accessibilityRole="button">
        <Ionicons name="pulse-outline" size={14} color={colors.textMuted} />
        <Text style={styles.linkText}>Check server connection</Text>
      </Pressable>
    </ComingSoon>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 },
  linkText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textMuted },
});
