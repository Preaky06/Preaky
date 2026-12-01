import { create } from 'qrcode';
import { useMemo, type ReactElement } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../constants/theme';

/** Marge blanche autour du code, en modules (la norme en recommande 4, le cadre papier complète). */
const QUIET_ZONE = 3;

/**
 * QR code dessiné en SVG, modules noirs sur papier, avec une bulle « … » jaune au centre.
 * Le niveau de correction H (30 %) garantit la lecture malgré le logo (moins de 5 % de la surface).
 */
export function RoomQrCode({ value, size, testID }: { value: string; size: number; testID?: string }): ReactElement {
  const { count, path } = useMemo(() => {
    const qr = create(value, { errorCorrectionLevel: 'H' });
    const modules = qr.modules;
    // Les modules noirs consécutifs d'une ligne forment un seul rectangle : tracé plus léger, sans jointures.
    let d = '';
    for (let row = 0; row < modules.size; row += 1) {
      let col = 0;
      while (col < modules.size) {
        if (!modules.data[row * modules.size + col]) {
          col += 1;
          continue;
        }
        const start = col;
        while (col < modules.size && modules.data[row * modules.size + col]) col += 1;
        d += `M${start + QUIET_ZONE} ${row + QUIET_ZONE}h${col - start}v1h${start - col}z`;
      }
    }
    return { count: modules.size, path: d };
  }, [value]);

  const total = count + QUIET_ZONE * 2;
  const center = total / 2;
  const logo = count * 0.12;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      testID={testID}
      accessibilityLabel={`QR code du lien ${value}`}
    >
      <Rect x={0} y={0} width={total} height={total} fill={colors.white} />
      <Path d={path} fill={colors.ink} />
      <Circle cx={center} cy={center} r={logo + 0.9} fill={colors.white} />
      <Circle cx={center} cy={center} r={logo} fill={colors.primary} stroke={colors.ink} strokeWidth={0.45} />
      <Circle cx={center - logo * 0.45} cy={center} r={logo * 0.16} fill={colors.ink} />
      <Circle cx={center} cy={center} r={logo * 0.16} fill={colors.ink} />
      <Circle cx={center + logo * 0.45} cy={center} r={logo * 0.16} fill={colors.ink} />
    </Svg>
  );
}
