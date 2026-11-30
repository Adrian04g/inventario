// app/_layout.jsx
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../api/queryClient';
import { useSession } from '../store/session';
import { colors } from '../theme';
import { useOfflineSync } from '../db/useOfflineSync';

export default function RootLayout() {
  const status = useSession((s) => s.status);
  const user = useSession((s) => s.user);
  const init = useSession((s) => s.init);
  useOfflineSync(status === 'signedIn' ? user : null);
  useEffect(() => { init(); }, [init]);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected
          guard={status === 'signedIn' && user?.rol === 'OWNER'}
          redirectTo="/productos"
        >
          <Stack.Screen
            name="nuevo-producto"
            options={{ headerShown: true, headerTitleAlign: 'center', title: 'Nuevo producto' }}
          />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}