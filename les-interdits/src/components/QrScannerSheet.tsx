import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, stroke } from '../constants/theme';
import { parseJoinLink } from '../logic/gameRules';
import { textStyles } from './typography';
import { AppButton, Sheet } from './ui';

const RETRY_DELAY_MS = 1_500;

/** Scanner de QR code de salon (caméra arrière). Renvoie le code dès qu'un QR valide est lu. */
export function QrScannerSheet({
  visible,
  onClose,
  onCode,
}: {
  visible: boolean;
  onClose: () => void;
  onCode: (code: string) => void;
}): ReactElement {
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return undefined;
    locked.current = false;
    setError(null);
    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [visible]);

  const handleScan = ({ data }: BarcodeScanningResult) => {
    if (locked.current) return;
    locked.current = true;
    const code = parseJoinLink(data);
    if (code) {
      onCode(code);
      return;
    }
    setError("Ce QR code n'est pas une invitation Mine de rien.");
    retryTimer.current = setTimeout(() => {
      locked.current = false;
    }, RETRY_DELAY_MS);
  };

  let content: ReactElement;
  if (!permission) {
    content = <ActivityIndicator color={colors.primary} size="large" />;
  } else if (!permission.granted) {
    content = (
      <View style={styles.permission}>
        <Text style={textStyles.body}>
          Autorise la caméra pour scanner le QR code affiché sur le téléphone de l'hôte.
        </Text>
        {permission.canAskAgain ? (
          <AppButton label="Autoriser la caméra" onPress={() => void requestPermission()} testID="scanner-allow" />
        ) : (
          <Text style={textStyles.muted}>
            L'accès a été refusé : active la caméra pour Mine de rien dans les réglages du téléphone, ou tape le code.
          </Text>
        )}
      </View>
    );
  } else {
    content = (
      <View style={styles.viewfinder}>
        {visible ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleScan}
          />
        ) : null}
        <View style={styles.frame} pointerEvents="none" />
      </View>
    );
  }

  return (
    <Sheet visible={visible} title="Scanner le QR code" onClose={onClose} testID="sheet-scanner">
      <Text style={textStyles.muted}>Vise le QR code affiché dans le salon de l'hôte.</Text>
      {content}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  permission: { gap: spacing.md },
  viewfinder: {
    alignSelf: 'center',
    width: 280,
    height: 280,
    borderRadius: radius.lg,
    borderWidth: stroke.border,
    borderColor: colors.ink,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 190,
    height: 190,
    borderRadius: radius.md,
    borderWidth: 4,
    borderColor: colors.primary,
  },
  error: { ...textStyles.small, color: colors.gold, textAlign: 'center' },
});
