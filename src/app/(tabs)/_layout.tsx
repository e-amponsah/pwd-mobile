import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatsCircleIcon, HouseIcon, UserCircleIcon, type Icon } from '@/components/icons';
import { haptic } from '@/lib/haptics';
import { TEXT_SCALES, useA11y } from '@/a11y/preferences';
import { font, useTextStyle, useTheme } from '@/theme';

/** The active tab sits in a soft green pill (Material-style), with a filled icon, so it's clear without colour alone. */
function TabIcon({ icon: I, focused, color }: { icon: Icon; focused: boolean; color: string }) {
  const t = useTheme();
  return (
    <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? t.tintStrong : 'transparent' }}>
      <I size={24} color={color} weight={focused ? 'fill' : 'regular'} />
    </View>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const text = useTextStyle();
  // Taller with larger text, so the labels are never cut off.
  const scale = TEXT_SCALES[useA11y().prefs.textScale];
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: {
          backgroundColor: t.surface,
          borderTopColor: t.line,
          height: 60 + 16 * scale + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 12),
        },
        tabBarLabelStyle: { ...text({ fontFamily: font.medium, fontSize: 12.5 }), marginTop: 2 },
        tabBarActiveBackgroundColor: 'transparent',
        sceneStyle: { backgroundColor: t.canvas },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color, focused }) => <TabIcon icon={HouseIcon} focused={focused} color={color as string} /> }}
      />
      <Tabs.Screen
        name="requests"
        options={{ title: 'Requests', tabBarIcon: ({ color, focused }) => <TabIcon icon={ChatsCircleIcon} focused={focused} color={color as string} /> }}
      />
      <Tabs.Screen
        name="me"
        options={{ title: 'Me', tabBarIcon: ({ color, focused }) => <TabIcon icon={UserCircleIcon} focused={focused} color={color as string} /> }}
      />
    </Tabs>
  );
}
