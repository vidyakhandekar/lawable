// EXPO_PUBLIC_* values are copied into the app bundle at build time, so anyone
// can read them. Only public values go here, never secret keys.
// Must be written as process.env.EXPO_PUBLIC_… (dot notation) for Expo to inline it.
export const API_URL: string | undefined = process.env.EXPO_PUBLIC_API_URL;
