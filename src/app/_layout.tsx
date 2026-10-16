import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { loadReceipts } from '@/lib/data/receipts';
import { c } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const head = {
  headerShown: true,
  headerShadowVisible: false,
  headerStyle: { backgroundColor: c.bg },
  headerTintColor: c.text,
  headerTitleStyle: { fontWeight: '700' },
} as const;

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadReceipts().finally(() => {
      setReady(true);
      SplashScreen.hideAsync().catch(() => {});
    });
  }, []);
  if (!ready) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="receipt/[chave]" options={{ ...head, title: 'Nota fiscal', headerBackTitle: 'Voltar' }} />
        <Stack.Screen name="product/[key]" options={{ ...head, title: 'Produto', headerBackTitle: 'Voltar' }} />
      </Stack>
    </>
  );
}
