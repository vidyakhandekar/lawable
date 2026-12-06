import { AskRequestSchema, type Area } from '@lawable/shared';
import { Ionicons } from '@react-native-vector-icons/ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { AREA_CARDS, type AreaCard } from '@/constants/areas';
import { areaAccents, colors, fonts, gradients, radii, shadows, spacing, type } from '@/theme';

// The same minimum the server enforces (AskRequestSchema in shared/src/chat.ts).
const MIN_QUESTION_LENGTH = 10;

// Home (Stitch design: design/lawable_home). The user types a problem, picks a
// legal area, and taps "Ask Lawable", which opens the Answer screen.
// Changes from the design (ARCHITECTURE §10): one logo, a readable badge,
// no act names under the cards, and no fake "Recent Consultation" card.
export default function HomeScreen() {
  const [question, setQuestion] = useState('');
  const [area, setArea] = useState<Area | null>(null);
  // A hint shown under the question box after a failed "Ask" tap.
  const [hint, setHint] = useState<string | null>(null);

  const trimmedLength = question.trim().length;

  function ask() {
    if (!area) {
      setHint('Please choose a legal area below, so Lawable knows which laws to search.');
      return;
    }
    // Validate with the shared schema, so the app and server agree on the rules.
    const checked = AskRequestSchema.safeParse({ question, area });
    if (!checked.success) {
      setHint(checked.error.issues[0]?.message ?? 'Please check your question.');
      return;
    }
    setHint(null);
    // Pass the question and area to the Answer screen as route params; that
    // screen calls the server. Params are strings in the URL, which is fine here.
    router.push({ pathname: '/answer', params: { question: checked.data.question, area: checked.data.area } });
  }

  function selectArea(card: AreaCard) {
    if (!card.available) {
      Alert.alert(`${card.title}: coming soon`, "Lawable can't answer questions in this area yet.");
      return;
    }
    // Tapping the selected card again un-selects it.
    setArea((current) => (current === card.id ? null : card.id));
    setHint(null);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets>
        {/* ── Hero card: greeting + question box ─────────────────────────── */}
        <LinearGradient
          colors={gradients.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}>
          <View style={styles.badge}>
            <Ionicons name="sparkles" size={13} color={colors.primary} />
            <Text style={styles.badgeText}>AI Legal Companion</Text>
          </View>
          <Text style={styles.namaste}>Namaste 🙏</Text>
          <Text style={styles.heroTitle}>What can we help you with today?</Text>

          <View style={styles.inputCard}>
            <View style={styles.inputTopRow}>
              <View style={styles.row}>
                <Ionicons name="lock-closed-outline" size={14} color={colors.primaryGlow} />
                <Text style={styles.inputTopLeft}>Free to use</Text>
              </View>
              <Text style={styles.inputTopRight}>Instant AI Assessment</Text>
            </View>

            <TextInput
              value={question}
              onChangeText={(text) => {
                setQuestion(text);
                if (hint) setHint(null);
              }}
              placeholder="Describe your problem in your own words… e.g. My employer hasn't paid my salary for two months"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={2000}
              style={styles.input}
              textAlignVertical="top"
              accessibilityLabel="Describe your problem in your own words"
            />

            <View style={styles.inputBottomRow}>
              <Text style={styles.inputBottomLeft}>
                {trimmedLength > 0 && trimmedLength < MIN_QUESTION_LENGTH
                  ? `${MIN_QUESTION_LENGTH - trimmedLength} more characters`
                  : // The design said "Private" too; dropped until personal details are screened (0015).
                    'Clear • Simple'}
              </Text>
              <Pressable
                onPress={ask}
                accessibilityRole="button"
                accessibilityLabel="Ask Lawable"
                style={({ pressed }) => [pressed && styles.pressed]}>
                <LinearGradient
                  colors={gradients.button}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.askButton}>
                  <Text style={styles.askText}>Ask Lawable</Text>
                  <Ionicons name="sparkles" size={15} color="#ffffff" />
                </LinearGradient>
              </Pressable>
            </View>
          </View>

          {hint && (
            <View style={styles.hint}>
              <Ionicons name="information-circle" size={16} color={colors.peachText} />
              <Text style={styles.hintText}>{hint}</Text>
            </View>
          )}
          {/* Decision 0015, shortcut 2: personal details aren't removed yet. */}
          <Text style={styles.privacyNote}>Please don't include names, phone numbers or other personal details.</Text>
        </LinearGradient>

        {/* ── Legal Domains: pick the area to search ─────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal Domains</Text>
          <Text style={styles.sectionSubtitle}>Choose the area your question is about.</Text>
          <View style={styles.grid}>
            {AREA_CARDS.map((card) => (
              <DomainCard
                key={card.id}
                card={card}
                selected={area === card.id}
                onPress={() => selectArea(card)}
              />
            ))}
          </View>
        </View>

        <View style={styles.footer}>
          <Ionicons name="information-circle-outline" size={15} color={colors.textMuted} />
          <Text style={styles.footerText}>This is legal information, not legal advice.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// One legal-area card. Selected = blue border, blue tint and a check mark, so
// the choice is obvious. Unavailable areas show "Coming soon".
function DomainCard({ card, selected, onPress }: { card: AreaCard; selected: boolean; onPress: () => void }) {
  const accent = areaAccents[card.id];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !card.available }}
      accessibilityLabel={`${card.title}${card.available ? '' : ', coming soon'}`}
      style={({ pressed }) => [
        styles.domainCard,
        selected && styles.domainCardSelected,
        !card.available && styles.domainCardUnavailable,
        pressed && styles.pressed,
      ]}>
      <View>
        <View style={styles.domainTop}>
          <View style={[styles.domainIcon, { backgroundColor: accent.tile }]}>
            <Ionicons name={card.icon} size={21} color={accent.icon} />
          </View>
          {selected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
        </View>
        <Text style={styles.domainTitle}>{card.title}</Text>
        <Text style={styles.domainDescription}>{card.description}</Text>
      </View>
      <View style={styles.domainFooter}>
        {card.available ? (
          <>
            <Text style={[styles.domainFooterText, { color: selected ? colors.primary : accent.text }]}>
              {selected ? 'Selected' : 'Ask about this'}
            </Text>
            <Ionicons
              name={selected ? 'checkmark' : 'chevron-forward'}
              size={14}
              color={selected ? colors.primary : accent.text}
            />
          </>
        ) : (
          <Text style={[styles.domainFooterText, { color: colors.textMuted }]}>Coming soon</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.xl, gap: spacing.xxl, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },

  // Hero
  hero: {
    borderRadius: radii.xxl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: '#e0e7ff',
    boxShadow: shadows.card,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderColor: '#e0e7ff',
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: spacing.sm,
  },
  badgeText: { ...type.labelMd, color: '#312e81' },
  namaste: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  heroTitle: { ...type.headlineMd, color: colors.text, marginTop: 4 },

  inputCard: {
    marginTop: spacing.lg,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    boxShadow: shadows.card,
  },
  inputTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  inputTopLeft: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textSecondary },
  inputTopRight: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  input: {
    ...type.bodyMd,
    color: colors.text,
    minHeight: 88,
    maxHeight: 180,
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  inputBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  inputBottomLeft: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.textMuted, flexShrink: 1 },
  askButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radii.full,
    boxShadow: shadows.button,
  },
  askText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: '#ffffff' },
  hint: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'flex-start',
    marginTop: spacing.md,
    backgroundColor: colors.peachSoft,
    borderColor: colors.peachBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 10,
  },
  hintText: { ...type.bodySm, color: colors.peachText, flex: 1 },
  privacyNote: { ...type.labelSm, fontFamily: fonts.body, color: colors.textSecondary, marginTop: spacing.md },

  // Domains
  section: { gap: spacing.md },
  sectionTitle: { ...type.headlineSm, color: colors.text },
  sectionSubtitle: { ...type.bodySm, color: colors.textSecondary, marginTop: -8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  domainCard: {
    // Two cards per row: half the width minus half the 14px gap.
    width: '47.8%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    padding: spacing.lg,
    justifyContent: 'space-between',
    boxShadow: shadows.card,
  },
  domainCardSelected: { borderColor: colors.primary, backgroundColor: '#f5f7ff' },
  domainCardUnavailable: { opacity: 0.75 },
  domainTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  domainIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  domainTitle: { ...type.titleSm, color: colors.text },
  domainDescription: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: '#64748b', marginTop: 6 },
  domainFooter: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  domainFooterText: { fontFamily: fonts.bodyMedium, fontSize: 12 },

  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  footerText: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
});
