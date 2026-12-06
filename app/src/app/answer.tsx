import {
  AreaSchema,
  type Answer,
  type Area,
  type AskResponse,
  type CitedLaw,
  type NextStep,
} from '@lawable/shared';
import { Ionicons, type IoniconsIconName } from '@react-native-vector-icons/ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AskError, askLawable } from '@/api/chat';
import { AppHeader } from '@/components/AppHeader';
import { areaTitle } from '@/constants/areas';
import { colors, fonts, gradients, radii, shadows, spacing, type } from '@/theme';

// What the screen is showing right now. One of four states:
//   loading → the calm "thinking" card while the server works (often 5–10 s)
//   answer / out_of_scope → the two kinds of reply in the contract (shared/src/chat.ts)
//   error   → no usable reply; shows the reason and a Retry button
type ScreenState =
  | { status: 'loading' }
  | { status: 'done'; response: AskResponse }
  | { status: 'error'; message: string };

// Legal Assessment screen (Stitch design: design/legal_assessment_action_plan).
// Opened from Home with the question and area as route params.
export default function AnswerScreen() {
  const params = useLocalSearchParams<{ question?: string; area?: string }>();
  const question = params.question ?? '';
  // Route params are plain strings, so check the area is one of our IDs.
  const parsedArea = AreaSchema.safeParse(params.area);
  const area: Area | null = parsedArea.success ? parsedArea.data : null;

  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  // Bumping this number re-runs the request (used by Retry).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!area) {
      setState({ status: 'error', message: 'No legal area was chosen. Please go back and pick one.' });
      return;
    }
    // If the user leaves (or retries) before the reply arrives, ignore the old reply.
    let cancelled = false;
    setState({ status: 'loading' });
    askLawable({ question, area })
      .then((response) => {
        if (!cancelled) setState({ status: 'done', response });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof AskError ? error.message : 'Something went wrong. Please try again.';
        setState({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
  }, [question, area, attempt]);

  const answer = state.status === 'done' && state.response.kind === 'answer' ? state.response : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <AppHeader showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <AssessmentHeader
          question={question}
          area={area}
          lawAsOn={answer?.lawAsOn ?? null}
          outOfScope={state.status === 'done' && state.response.kind === 'out_of_scope'}
        />

        {state.status === 'loading' && <ThinkingCard />}
        {state.status === 'error' && <ErrorCard message={state.message} onRetry={() => setAttempt((n) => n + 1)} />}
        {state.status === 'done' && state.response.kind === 'out_of_scope' && (
          <OutOfScopeCard message={state.response.message} />
        )}
        {answer && <AnswerSections answer={answer} />}
      </ScrollView>

      {/* Follow-up bar from the design. Follow-ups aren't in this demo (0015), so it is disabled. */}
      {answer && (
        <View style={styles.followUpBar}>
          <View style={styles.followUpInput}>
            <Ionicons name="chatbubble-ellipses-outline" size={17} color={colors.textMuted} />
            <TextInput
              editable={false}
              placeholder="Follow-up questions: coming soon"
              placeholderTextColor={colors.textMuted}
              style={styles.followUpText}
            />
            <View style={styles.followUpSend}>
              <Ionicons name="arrow-up" size={16} color="#ffffff" />
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ─── Header card ─────────────────────────────────────────────────────────────

// The gradient card at the top: badge, a short version of the question,
// "Based on law as of …" (only when the server gives a date), and the disclaimer.
function AssessmentHeader({
  question,
  area,
  lawAsOn,
  outOfScope,
}: {
  question: string;
  area: Area | null;
  lawAsOn: string | null;
  outOfScope: boolean;
}) {
  return (
    <LinearGradient
      colors={gradients.assessment}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.headerCard}>
      <View style={styles.headerTopRow}>
        <View style={styles.aiBadge}>
          <Ionicons name="sparkles" size={12} color={colors.primary} />
          <Text style={styles.aiBadgeText}>AI Legal Assessment</Text>
        </View>
        {outOfScope ? (
          <View style={styles.outChip}>
            <View style={styles.outDot} />
            <Text style={styles.outChipText}>Out of scope</Text>
          </View>
        ) : (
          area && <Text style={styles.headerArea}>{areaTitle(area)}</Text>
        )}
      </View>

      <Text style={styles.headerTitle} numberOfLines={3}>
        {shortTitle(question)}
      </Text>

      <View style={styles.headerFooter}>
        {lawAsOn && (
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={15} color={colors.primary} />
            <Text style={styles.lawAsOn}>Based on law as of {formatDate(lawAsOn)}</Text>
          </View>
        )}
        <View style={styles.row}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
          <Text style={styles.disclaimer}>This is legal information, not legal advice.</Text>
        </View>
      </View>
    </LinearGradient>
  );
}

// ─── The four answer sections ───────────────────────────────────────────────

function AnswerSections({ answer }: { answer: Answer }) {
  return (
    <>
      <SectionCard number={1} title="Your Situation">
        <View style={styles.situation}>
          <Text style={styles.body}>{answer.situation}</Text>
        </View>
      </SectionCard>

      <SectionCard number={2} title="Laws That Apply">
        <View style={styles.list}>
          {answer.laws.map((law, i) => (
            <LawCard key={law.chunkId} law={law} tint={i % 2 === 0 ? 'lavender' : 'peach'} />
          ))}
        </View>
      </SectionCard>

      <SectionCard number={3} title="Your Next Steps">
        {answer.nextSteps.length === 0 ? (
          <Text style={styles.body}>No specific steps were found in the law Lawable searched.</Text>
        ) : (
          <View style={styles.list}>
            {answer.nextSteps.map((step, i) => (
              <StepRow key={i} number={i + 1} step={step} />
            ))}
          </View>
        )}
      </SectionCard>

      {/* The design's card also listed legal-aid phone numbers. Those aren't
          verified yet (decision 0015, shortcut 4), so only the advice is shown. */}
      <SectionCard number={4} title="When to get a lawyer">
        <View style={styles.lawyerPanel}>
          <Text style={styles.body}>{answer.lawyer.whenToGetOne}</Text>
        </View>
      </SectionCard>

      <Pressable
        onPress={() => Alert.alert('Feedback: coming soon', 'Sending feedback will be added in a later version.')}
        style={({ pressed }) => [styles.feedback, pressed && { opacity: 0.7 }]}
        accessibilityRole="button">
        <Ionicons name="thumbs-up-outline" size={16} color={colors.textMuted} />
        <Text style={styles.feedbackText}>Give feedback</Text>
        <Text style={styles.soonTag}>Coming soon</Text>
      </Pressable>
    </>
  );
}

// A white card with a numbered circle and a title, like the design's four cards.
function SectionCard({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTitleRow}>
        <View style={styles.numberCircle}>
          <Text style={styles.numberText}>{number}</Text>
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

// One cited law. Act name, section, heading and link come from OUR database
// (via the server), never from the model; only plainSummary is model-written.
function LawCard({ law, tint }: { law: CitedLaw; tint: 'lavender' | 'peach' }) {
  async function openSource() {
    try {
      // Opens the official page in an in-app browser (Safari view on iOS).
      await WebBrowser.openBrowserAsync(law.sourceUrl);
    } catch {
      Alert.alert("Couldn't open the source", law.sourceUrl);
    }
  }

  return (
    <View style={[styles.lawCard, tint === 'lavender' ? styles.lawLavender : styles.lawPeach]}>
      <View style={styles.lawTopRow}>
        <Text style={styles.lawAct}>{law.actName}</Text>
        <Pressable onPress={openSource} hitSlop={8} accessibilityRole="link" accessibilityLabel="View source">
          <Text style={styles.viewSource}>View source ↗</Text>
        </Pressable>
      </View>
      <Text style={styles.lawSection}>
        Section {law.section}: {law.sectionHeading}
      </Text>
      <Text style={styles.lawSummary}>{law.plainSummary}</Text>
    </View>
  );
}

// One numbered next step, with its optional details underneath.
function StepRow({ number, step }: { number: number; step: NextStep }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <View style={styles.stepCard}>
        <Text style={styles.stepTitle}>{step.title}</Text>
        <Text style={styles.stepDetail}>{step.detail}</Text>
        {step.whoToApproach && <StepDetail icon="business-outline" label="Who to approach" value={step.whoToApproach} />}
        {step.documents && step.documents.length > 0 && (
          <StepDetail icon="document-text-outline" label="Documents" value={step.documents.map((d) => `• ${d}`).join('\n')} />
        )}
        {step.deadline && <StepDetail icon="time-outline" label="Deadline" value={step.deadline} />}
      </View>
    </View>
  );
}

function StepDetail({ icon, label, value }: { icon: IoniconsIconName; label: string; value: string }) {
  return (
    <View style={styles.stepDetailRow}>
      <Ionicons name={icon} size={14} color={colors.mintText} style={{ marginTop: 2 }} />
      <Text style={styles.stepDetailText}>
        <Text style={styles.stepDetailLabel}>{label}: </Text>
        {value}
      </Text>
    </View>
  );
}

// ─── Loading, out-of-scope and error states ─────────────────────────────────

// Messages shown in turn while waiting. They describe what the server really
// does (decision 0015): search our law library, then write a plain answer.
const THINKING_STEPS = [
  'Reading your question…',
  'Searching the law library…',
  'Checking the sections that match…',
  'Writing a plain-language answer…',
];

// A calm "thinking" card: a softly pulsing sparkle and a changing line of text.
function ThinkingCard() {
  // One animated number (0 → 1 → 0) drives both the size and the fade.
  // useState's initialiser creates it once and keeps it across re-renders.
  const [pulse] = useState(() => new Animated.Value(0));
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Pulse: grow and fade in, then shrink back, forever (runs on the native thread).
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    // Move to the next message every 2.5 s, stopping on the last one.
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, THINKING_STEPS.length - 1)), 2500);
    return () => {
      loop.stop();
      clearInterval(timer);
    };
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <View style={[styles.card, styles.centerCard]} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.thinkingOrb, { transform: [{ scale }], opacity }]}>
        <Ionicons name="sparkles" size={28} color={colors.primary} />
      </Animated.View>
      <Text style={styles.stateTitle}>Lawable is thinking</Text>
      <Text style={styles.stateBody}>{THINKING_STEPS[step]}</Text>
      <Text style={styles.stateHint}>This can take a few seconds.</Text>
    </View>
  );
}

// Nothing in our law library matched. We show ONLY the server's message:
// the design's example named a specific law, which the out-of-scope rule forbids.
function OutOfScopeCard({ message }: { message: string }) {
  return (
    <LinearGradient
      colors={['#fff7ed', '#fffbf5']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, styles.outCard]}>
      <View style={styles.outIcon}>
        <Ionicons name="compass-outline" size={24} color={colors.peach} />
      </View>
      <Text style={styles.stateTitle}>Lawable can't answer this yet</Text>
      <Text style={[styles.body, styles.outMessage]}>{message}</Text>
      <SecondaryButton icon="arrow-back" label="Ask a different question" onPress={() => router.back()} />
    </LinearGradient>
  );
}

// The server couldn't be reached or returned an error. Retry runs the request again.
function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={[styles.card, styles.centerCard]}>
      <View style={styles.errorIcon}>
        <Ionicons name="cloud-offline-outline" size={26} color={colors.error} />
      </View>
      <Text style={styles.stateTitle}>Something went wrong</Text>
      <Text style={styles.stateBody}>{message}</Text>
      <Pressable
        onPress={onRetry}
        style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.85 }]}
        accessibilityRole="button">
        <Ionicons name="refresh" size={16} color="#ffffff" />
        <Text style={styles.primaryButtonText}>Retry</Text>
      </Pressable>
      <SecondaryButton icon="arrow-back" label="Back to Home" onPress={() => router.back()} />
    </View>
  );
}

function SecondaryButton({ icon, label, onPress }: { icon: IoniconsIconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.secondaryButton, pressed && { opacity: 0.7 }]}
      accessibilityRole="button">
      <Ionicons name={icon} size={15} color={colors.textSecondary} />
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

// The header title is a short version of the user's question: the first
// sentence, cut at a word boundary to about 80 characters.
function shortTitle(question: string): string {
  // Everything up to the first ". ", "? " or "! " (or the whole text if none).
  const trimmed = question.trim();
  const end = trimmed.search(/[.?!]\s/);
  const firstSentence = end === -1 ? trimmed : trimmed.slice(0, end + 1);
  if (firstSentence.length <= 80) return firstSentence;
  const cut = firstSentence.slice(0, 80);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : 80)}…`;
}

// "2026-11-03" → "3 Nov 2026". Done by hand so it looks the same on every phone.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: spacing.lg, gap: 14, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { ...type.bodySm, color: colors.textSecondary },

  // Header card
  headerCard: {
    borderRadius: radii.xl,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
    boxShadow: shadows.card,
  },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  aiBadgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.primary },
  headerArea: { fontFamily: fonts.bodyMedium, fontSize: 11, color: '#64748b' },
  headerTitle: { ...type.titleMd, color: colors.text },
  headerFooter: { gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(147, 197, 253, 0.4)' },
  lawAsOn: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#334155' },
  disclaimer: { fontFamily: fonts.body, fontSize: 11, color: colors.textSecondary },
  outChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.peachSoft,
    borderColor: colors.peachBorder,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  outDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.peachText },
  outChipText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.peachText },

  // Section cards
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    boxShadow: shadows.card,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  numberCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(45, 76, 215, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.primary },
  cardTitle: { ...type.titleMd, color: colors.text, flex: 1 },
  list: { gap: 10 },

  situation: { paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: 'rgba(45, 76, 215, 0.4)' },

  lawCard: { padding: 14, borderRadius: radii.md, borderWidth: 1, gap: 6 },
  lawLavender: { backgroundColor: '#f6f4ff', borderColor: '#ede9fe' },
  lawPeach: { backgroundColor: '#fffaf3', borderColor: '#ffedd5' },
  lawTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  lawAct: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18, color: '#1e293b', flex: 1 },
  viewSource: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: colors.primary },
  lawSection: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 17, color: '#334155' },
  lawSummary: { fontFamily: fonts.body, fontSize: 12, lineHeight: 19, color: colors.textSecondary },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumberText: { fontFamily: fonts.bodySemiBold, fontSize: 11, color: '#ffffff' },
  stepCard: {
    flex: 1,
    backgroundColor: 'rgba(230, 247, 242, 0.6)',
    borderColor: colors.mintBorder,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  stepTitle: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18, color: '#1e293b' },
  stepDetail: { fontFamily: fonts.body, fontSize: 12, lineHeight: 19, color: colors.textSecondary },
  stepDetailRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  stepDetailText: { flex: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.textSecondary },
  stepDetailLabel: { fontFamily: fonts.bodySemiBold, color: colors.mintText },

  lawyerPanel: {
    padding: 14,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },

  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  feedbackText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textSecondary },
  soonTag: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 10,
    color: colors.peachText,
    backgroundColor: colors.peachSoft,
    borderRadius: radii.full,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  // States
  centerCard: { alignItems: 'center', gap: 10, paddingVertical: spacing.xxxl },
  stateTitle: { ...type.headlineSm, color: colors.text, textAlign: 'center' },
  stateBody: { ...type.bodyMd, color: colors.textSecondary, textAlign: 'center' },
  stateHint: { ...type.labelMd, fontFamily: fonts.body, color: colors.textMuted },
  thinkingOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    boxShadow: '0px 0px 24px 4px rgba(79, 107, 245, 0.25)',
  },
  outCard: { gap: 12, borderColor: colors.peachBorder, alignItems: 'center' },
  outIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outMessage: { textAlign: 'center', fontSize: 14, lineHeight: 22 },
  errorIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    paddingHorizontal: 28,
    paddingVertical: 12,
    boxShadow: shadows.button,
  },
  primaryButtonText: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: '#ffffff' },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.full,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  secondaryButtonText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textSecondary },

  // Follow-up bar (disabled)
  followUpBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  followUpInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 5,
  },
  followUpText: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text, paddingVertical: 4 },
  followUpSend: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    opacity: 0.35,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
