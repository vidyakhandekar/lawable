import { Ionicons, type IoniconsIconName } from '@react-native-vector-icons/ionicons';
import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';

import { colors, fonts } from '@/theme';

// The bottom tab bar from the Stitch designs: Home, My Chats, Help, Profile.
// Only Home works in this demo slice (decision 0015); the others say "Coming soon".
// These are JavaScript tabs (bundled with Expo Router since SDK 56), which we
// can style freely to match the design.
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: '#64748b',
        tabBarLabelStyle: { fontFamily: fonts.bodySemiBold, fontSize: 11 },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen
        name="chats"
        options={{ title: 'My Chats', tabBarIcon: tabIcon('chatbubble', 'chatbubble-outline') }}
      />
      <Tabs.Screen name="help" options={{ title: 'Help', tabBarIcon: tabIcon('help-buoy', 'help-buoy-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }} />
    </Tabs>
  );
}

// Builds a tab icon: filled inside a soft pill when the tab is active,
// outlined when it isn't (like the design).
function tabIcon(active: IoniconsIconName, inactive: IoniconsIconName) {
  return function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return (
      <View style={[styles.pill, focused && styles.pillActive]}>
        <Ionicons name={focused ? active : inactive} size={20} color={color} />
      </View>
    );
  };
}

const styles = StyleSheet.create({
  pill: { width: 44, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primarySoft },
});
