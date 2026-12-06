// The app's design tokens: colours, fonts, text styles, corner radii, spacing.
// Source: design/serene_legal_intelligence/DESIGN.md (frontmatter values), plus a
// few slate greys the Stitch screens use. Screens import from here instead of
// typing hex codes, so one change here restyles the whole app.

import type { TextStyle } from 'react-native';

export const colors = {
  // One primary blue (ARCHITECTURE §10). #4f6bf5 is kept only as a glow tint.
  primary: '#2d4cd7',
  primaryContainer: '#4b67f1',
  primaryGlow: '#4f6bf5',
  primarySoft: '#eef2ff', // light lavender fill for chips, badges, the active tab pill
  primaryFixed: '#dee1ff',
  onPrimary: '#ffffff',

  // Backgrounds, from lightest "card" to the page wash.
  surface: '#f8f9ff', // page background
  card: '#ffffff',
  surfaceContainerLow: '#eff4ff',
  surfaceContainer: '#e5eeff',

  // Text
  text: '#0b1c30',
  textSecondary: '#475569',
  textMuted: '#94a3b8',

  // Lines
  border: '#e2e8f0',
  borderSoft: '#eef2f7',

  // Mint = positive / next steps (DESIGN.md "secondary").
  mint: '#10b981',
  mintSoft: '#e6f7f2',
  mintBorder: '#bdeedb',
  mintText: '#065f46',

  // Peach = warm accent / "coming soon" / out of scope (DESIGN.md "tertiary").
  peach: '#f97316',
  peachSoft: '#fff7ed',
  peachBorder: '#fed7aa',
  peachText: '#9a3412',

  // Emergency red. The Stitch screens used three different reds; we pick ONE (ARCHITECTURE §10).
  emergency: '#ef4444',

  // Error states (DESIGN.md "error").
  error: '#ba1a1a',
  errorSoft: '#ffdad6',
} as const;

// Accent colours for the four legal-area cards on Home (icon tile + footer text).
export const areaAccents = {
  worker: { tile: '#ecfdf5', icon: '#059669', text: '#047857' }, // emerald
  land: { tile: '#fffbeb', icon: '#d97706', text: '#b45309' }, // amber
  women_at_work: { tile: '#fff1f2', icon: '#f43f5e', text: '#e11d48' }, // rose
  corporate: { tile: '#f0f9ff', icon: '#0284c7', text: '#0369a1' }, // sky
} as const;

// Font family names. They must match the keys passed to useFonts() in
// src/app/_layout.tsx. With custom fonts each weight is its own family, so we
// pick the weight by family name rather than by `fontWeight`.
export const fonts = {
  headingSemiBold: 'PlusJakartaSans_600SemiBold',
  headingBold: 'PlusJakartaSans_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

// Text styles named like DESIGN.md's typography scale (mobile sizes).
export const type = {
  headlineMd: { fontFamily: fonts.headingBold, fontSize: 22, lineHeight: 29, letterSpacing: -0.3 },
  headlineSm: { fontFamily: fonts.headingBold, fontSize: 18, lineHeight: 26, letterSpacing: -0.2 },
  titleMd: { fontFamily: fonts.headingBold, fontSize: 16, lineHeight: 22 },
  titleSm: { fontFamily: fonts.headingSemiBold, fontSize: 15, lineHeight: 21 },
  bodyMd: { fontFamily: fonts.body, fontSize: 14, lineHeight: 22 },
  bodySm: { fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  labelLg: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18 },
  labelMd: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16 },
  labelSm: { fontFamily: fonts.bodyMedium, fontSize: 11, lineHeight: 14 },
} satisfies Record<string, TextStyle>;

// Corner radii (DESIGN.md "rounded", 1rem = 16px).
export const radii = {
  sm: 8,
  md: 12,
  lg: 16, // inputs, inner panels
  xl: 20, // cards
  xxl: 24, // hero card
  full: 9999, // pills: buttons, badges, chips
} as const;

// Spacing on a 4/8px rhythm (DESIGN.md "spacing", mobile values).
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20, // page side margin on mobile (1.25rem)
  xxl: 24,
  xxxl: 32,
} as const;

// Soft shadows (DESIGN.md "Elevation"). React Native 0.76+ understands the CSS
// `boxShadow` syntax, so we can copy the design's values almost as written.
export const shadows = {
  card: '0px 4px 20px -2px rgba(79, 107, 245, 0.06), 0px 2px 6px -1px rgba(15, 23, 42, 0.04)',
  button: '0px 6px 16px -4px rgba(79, 107, 245, 0.45)',
  emergency: '0px 4px 10px -2px rgba(239, 68, 68, 0.35)',
} as const;

// Gradients for the "AI" cards (hero on Home, header on Answer).
export const gradients = {
  hero: ['#f0f4ff', '#eef2ff', '#e6f0fa'],
  assessment: ['#ede9fe', '#e0ecff', '#e8f4fe'],
  button: ['#4338ca', '#2d4cd7', '#4338ca'],
} as const;
