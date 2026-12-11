import '../global.css';
import 'react-native-gesture-handler';
import 'react-native-reanimated';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { useRouter, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, View, useWindowDimensions } from 'react-native';
import { GuardedStack } from '@/features/account/GuardedStack';
import { queryClient } from '@/lib/query-client';
import { runStartup } from '@/lib/startup';
import { useThemePreference, useTokens } from '@/theme/theme';
import { Button, EmptyState, Screen } from '@/ui';

/** Last-resort screen for a render crash. The error itself is not shown (it may hold personal data). */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <Screen>
    <EmptyState illustration="error-generic" title="Something went wrong" description="This screen could not be shown. Try loading it again." action={<Button title="Try again" icon="RotateCw" onPress={() => void retry()} />} />
  </Screen>;
}

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** Web preview on a wide window: keep the phone layout in a centred 480 px column over a calm backdrop (TASK-074 A-E9). */
function PhoneColumn({ children }: { children: ReactNode }) {
  const tokens = useTokens();
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width <= 520) return <>{children}</>;
  return <View style={{ flex: 1, alignItems: 'center', backgroundColor: tokens.muted }}>
    <View style={{ flex: 1, width: '100%', maxWidth: 480, backgroundColor: tokens.background, borderLeftWidth: 1, borderRightWidth: 1, borderColor: tokens.border, overflow: 'hidden' }}>{children}</View>
  </View>;
}

export default function RootLayout() {
  const { colorScheme } = useThemePreference();
  const tokens = useTokens();
  const { setColorScheme } = useColorScheme();
  const router = useRouter();
  const [launchReady, setLaunchReady] = useState(false);
  // Be Vietnam Pro for display, titles and money; body text stays on the platform font (DESIGN.md §3).
  const [fontsLoaded, fontError] = useFonts({ BeVietnamPro_500Medium, BeVietnamPro_600SemiBold, BeVietnamPro_700Bold });
  const ready = launchReady && (fontsLoaded || Boolean(fontError));

  useEffect(() => {
    setColorScheme(colorScheme);
  }, [colorScheme, setColorScheme]);

  useEffect(() => {
    let active = true;
    void runStartup((route) => router.replace(route), () => { if (active) setLaunchReady(true); });
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (fontError) console.warn('Be Vietnam Pro failed to load; falling back to the platform font.', fontError);
  }, [fontError]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: tokens.background, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator color={tokens.primary} /></View>;
  }

  return <QueryClientProvider client={queryClient}>
    <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
    <PhoneColumn><GuardedStack /></PhoneColumn>
  </QueryClientProvider>;
}
