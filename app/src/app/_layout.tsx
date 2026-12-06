import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { colors } from '@/theme';

// Keep the splash screen up until the fonts are loaded, so text never
// "jumps" from the system font to ours.
SplashScreen.preventAutoHideAsync();

// The root navigator is a Stack:
//   (tabs)      → the bottom tab bar (Home, My Chats, Help, Profile)
//   answer      → the Legal Assessment screen, pushed on top of the tabs
//   setup-check → the Phase 1 "can the phone reach the server?" screen,
//                 opened from the Profile tab
export default function RootLayout() {
  // useFonts loads font files at runtime. This works in Expo Go (the
  // expo-font config plugin would embed them, but needs a development build).
  // Only the weights we use are loaded, to keep start-up quick.
  const [loaded, error] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  // If loading fails we still show the app (in the system font) rather than
  // a blank screen.
  if (!loaded && !error) return null;

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="answer" />
        <Stack.Screen name="setup-check" />
      </Stack>
    </>
  );
}
