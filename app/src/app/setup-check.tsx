import { HealthResponseSchema, type HealthResponse } from '@lawable/shared';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_URL } from '@/api/config';
import { AppHeader } from '@/components/AppHeader';
import { colors, fonts, radii, shadows, spacing, type } from '@/theme';

type Check =
  | { state: 'loading' }
  | { state: 'ok'; health: HealthResponse }
  | { state: 'error'; message: string };

// Phase 1 setup check, kept as a small developer tool (opened from Profile).
// It proves the phone can reach the server's /health route and that the
// shared zod schemas work inside the app. Useful when the Answer screen says
// "Couldn't reach the server": this tells you whether the network is the problem.
export default function SetupCheckScreen() {
  const [check, setCheck] = useState<Check>({ state: 'loading' });

  async function runCheck() {
    setCheck({ state: 'loading' });
    if (!API_URL) {
      setCheck({ state: 'error', message: 'EXPO_PUBLIC_API_URL is not set in app/.env' });
      return;
    }
    try {
      const response = await fetch(`${API_URL}/health`);
      const health = HealthResponseSchema.parse(await response.json());
      setCheck({ state: 'ok', health });
    } catch (error) {
      setCheck({ state: 'error', message: (error as Error).message });
    }
  }

  useEffect(() => {
    runCheck();
  }, []);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <AppHeader showBack />
      <View style={styles.body}>
        <Text style={styles.title}>Server connection check</Text>
        <Text style={styles.subtitle}>For testing: can this phone reach the Lawable server?</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Server</Text>
          <Text style={styles.mono}>{API_URL ?? '(not set)'}</Text>

          {check.state === 'loading' && <ActivityIndicator color={colors.primary} />}
          {check.state === 'ok' && (
            <Text style={[styles.status, { color: colors.mintText }]}>
              ✓ Connected · server time {check.health.time}
            </Text>
          )}
          {check.state === 'error' && <Text style={[styles.status, { color: colors.error }]}>✗ {check.message}</Text>}
        </View>

        <Pressable style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]} onPress={runCheck}>
          <Text style={styles.buttonText}>Check again</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { padding: spacing.xl, gap: spacing.lg },
  title: { ...type.headlineMd, color: colors.text },
  subtitle: { ...type.bodyMd, color: colors.textSecondary },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    boxShadow: shadows.card,
  },
  label: { ...type.labelMd, color: colors.textSecondary },
  // iOS has no font called "monospace", so name Menlo there.
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), color: colors.text },
  status: { ...type.bodyMd, marginTop: spacing.sm },
  button: { backgroundColor: colors.primary, borderRadius: radii.full, paddingVertical: 14, alignItems: 'center' },
  buttonText: { fontFamily: fonts.bodySemiBold, color: colors.onPrimary, fontSize: 15 },
});
