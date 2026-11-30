import { useEffect } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { invalidarInventario } from '../api/queryClient';
import { mensajeDeError } from '../api/errors';
import { useOfflineSync as useOfflineSyncStore } from '../store/offlineSync';
import { refreshOutboxSummary, retryOutboxNow, stopScheduledSync, syncOutbox } from './syncService';

export function useOfflineSync(user) {
  const userId = user?.id;
  const businessId = user?.business?.id;

  useEffect(() => {
    if (!userId || !businessId) {
      useOfflineSyncStore.getState().reset();
      return undefined;
    }

    const owner = { userId, businessId };
    useOfflineSyncStore.getState().reset();
    let mounted = true;
    let previousConnection = null;
    const reportError = (error) => {
      if (mounted) useOfflineSyncStore.getState().setError(mensajeDeError(error));
    };
    const refresh = () => refreshOutboxSummary(owner).catch(reportError);
    const handleNetwork = (state, forceRefresh = false) => {
      if (!mounted) return;
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      useOfflineSyncStore.getState().setConnected(connected);
      onlineManager.setOnline(connected);
      if (connected && (forceRefresh || previousConnection !== true)) invalidarInventario();
      previousConnection = connected;
      if (connected && (forceRefresh || previousConnection !== true)) {
        retryOutboxNow(owner).catch(reportError);
      } else if (connected) {
        syncOutbox(owner).catch(reportError);
      }
      else refresh();
    };

    const unsubscribe = NetInfo.addEventListener(handleNetwork);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        NetInfo.fetch().then((network) => handleNetwork(network, true)).catch(reportError);
      }
    });
    NetInfo.fetch().then(handleNetwork).catch(reportError);

    return () => {
      mounted = false;
      unsubscribe();
      appStateSubscription.remove();
      stopScheduledSync(owner);
    };
  }, [businessId, userId]);
}
