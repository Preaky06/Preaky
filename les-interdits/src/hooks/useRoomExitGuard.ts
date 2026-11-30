import { useNavigation, type NavigationAction } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Actions de retour déclenchées par l'utilisateur (bouton retour, geste) : elles demandent confirmation. */
const USER_BACK_ACTIONS = new Set(['GO_BACK', 'POP']);

/**
 * Intercepte le retour arrière tant que `guardActive` est vrai et affiche une confirmation.
 * Les navigations programmatiques (replace, popTo, reset) restent libres.
 */
export function useRoomExitGuard(guardActive: boolean): {
  confirmVisible: boolean;
  requestExit: () => void;
  cancelExit: () => void;
  /** Exécute `leave`, puis reprend la navigation interceptée (ou `fallback`). */
  confirmExit: (leave: () => Promise<void>, fallback: () => void) => Promise<void>;
} {
  const navigation = useNavigation();
  const [confirmVisible, setConfirmVisible] = useState(false);
  const pendingAction = useRef<NavigationAction | null>(null);
  const bypass = useRef(false);
  const activeRef = useRef(guardActive);

  useEffect(() => {
    activeRef.current = guardActive;
  }, [guardActive]);

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (bypass.current || !activeRef.current || !USER_BACK_ACTIONS.has(event.data.action.type)) return;
        event.preventDefault();
        pendingAction.current = event.data.action;
        setConfirmVisible(true);
      }),
    [navigation],
  );

  const requestExit = useCallback(() => {
    pendingAction.current = null;
    setConfirmVisible(true);
  }, []);

  const cancelExit = useCallback(() => {
    pendingAction.current = null;
    setConfirmVisible(false);
  }, []);

  const confirmExit = useCallback(
    async (leave: () => Promise<void>, fallback: () => void) => {
      setConfirmVisible(false);
      bypass.current = true;
      await leave();
      const action = pendingAction.current;
      pendingAction.current = null;
      if (action) navigation.dispatch(action);
      else fallback();
    },
    [navigation],
  );

  return { confirmVisible, requestExit, cancelExit, confirmExit };
}
