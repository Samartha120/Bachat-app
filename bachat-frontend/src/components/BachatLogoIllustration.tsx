import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Polyline,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

interface LogoProps {
  isDark?: boolean;
  size?: number;
}

/**
 * Clean 3-leaf sprout brand mark matching the Bacchat header icon.
 */
export const BachatBrandMark: React.FC<LogoProps> = ({ isDark = false, size = 28 }) => {
  const strokeColor = isDark ? '#34D399' : '#14532D';
  const fillAccent = isDark ? 'rgba(52, 211, 153, 0.18)' : 'rgba(20, 83, 45, 0.10)';

  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      {/* Center rising leaf */}
      <Path
        d="M18 4C14.5 8.5 14.5 14.5 18 19C21.5 14.5 21.5 8.5 18 4Z"
        fill={fillAccent}
        stroke={strokeColor}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left leaf */}
      <Path
        d="M6 12C6 18.5 10.5 23 17 23C16.5 16.8 12.5 12.5 6 12Z"
        fill={fillAccent}
        stroke={strokeColor}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right leaf */}
      <Path
        d="M30 12C23.5 12.5 19.5 16.8 19 23C25.5 23 30 18.5 30 12Z"
        fill={fillAccent}
        stroke={strokeColor}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Stem & base */}
      <Path
        d="M18 19V30M11 26.5C13.5 28.5 15.8 29.5 18 29.5C20.2 29.5 22.5 28.5 25 26.5"
        stroke={strokeColor}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

/**
 * Hero financial growth & savings emblem replacing the ATM card on AuthGate.
 * Mirrors the segmented ring, rising bars, upward growth arrow, and gold vault coin.
 */
export const BachatHeroLogo: React.FC<{ isDark?: boolean; width?: number; height?: number }> = ({
  isDark = false,
  width = 240,
  height = 152,
}) => {
  const arrowStroke = isDark ? '#34D399' : '#166534';
  const nodeFill = isDark ? '#10B981' : '#1E6B4B';
  const faintRing = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(20, 83, 45, 0.12)';
  const frostSeg1 = isDark ? 'rgba(226, 232, 240, 0.22)' : '#DCE8E2';
  const frostSeg2 = isDark ? 'rgba(52, 211, 153, 0.24)' : 'rgba(148, 196, 174, 0.55)';
  const faintWave = isDark ? 'rgba(245, 158, 11, 0.28)' : 'rgba(217, 155, 38, 0.35)';

  return (
    <Svg width={width} height={height} viewBox="0 0 260 164" fill="none">
      <Defs>
        <SvgLinearGradient id="segEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={isDark ? '#10B981' : '#256D4E'} />
          <Stop offset="100%" stopColor={isDark ? '#059669' : '#144B34'} />
        </SvgLinearGradient>

        <SvgLinearGradient id="segDeep" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={isDark ? '#047857' : '#17543B'} />
          <Stop offset="100%" stopColor={isDark ? '#065F46' : '#0E3A28'} />
        </SvgLinearGradient>

        <SvgLinearGradient id="barGold" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FBBF24" stopOpacity={0.78} />
          <Stop offset="100%" stopColor="#F59E0B" stopOpacity={0.18} />
        </SvgLinearGradient>

        <SvgLinearGradient id="barGreen1" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={isDark ? '#34D399' : '#4D9075'} stopOpacity={0.82} />
          <Stop offset="100%" stopColor={isDark ? '#059669' : '#2D6B52'} stopOpacity={0.22} />
        </SvgLinearGradient>

        <SvgLinearGradient id="barGreen2" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={isDark ? '#10B981' : '#2D6B52'} stopOpacity={0.95} />
          <Stop offset="100%" stopColor={isDark ? '#047857' : '#1B4D38'} stopOpacity={0.35} />
        </SvgLinearGradient>

        <SvgLinearGradient id="coinRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FEF08A" />
          <Stop offset="50%" stopColor="#F59E0B" />
          <Stop offset="100%" stopColor="#B45309" />
        </SvgLinearGradient>

        <SvgLinearGradient id="coinFace" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FDE68A" />
          <Stop offset="100%" stopColor="#F59E0B" />
        </SvgLinearGradient>

        <RadialGradient id="coinGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor="#FBBF24" stopOpacity={0.45} />
          <Stop offset="100%" stopColor="#FBBF24" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Subtle background secondary ring on the left */}
      <Circle
        cx="58"
        cy="86"
        r="24"
        stroke={faintRing}
        strokeWidth="9"
        strokeDasharray="110 45"
        strokeLinecap="round"
      />

      {/* Faint background trend line */}
      <Polyline
        points="16,130 46,112 70,122 106,96 144,104 188,62"
        stroke={faintWave}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Main Segmented Donut Ring (Center 116, 86, Radius 44) */}
      {/* Top-Left frosted segment */}
      <Path
        d="M 73.5 74.6 A 44 44 0 0 1 114 42.1"
        stroke={frostSeg1}
        strokeWidth="17"
        strokeLinecap="butt"
      />
      {/* Top-Right deep emerald segment */}
      <Path
        d="M 118 42.1 A 44 44 0 0 1 159.8 83"
        stroke="url(#segEmerald)"
        strokeWidth="17"
        strokeLinecap="butt"
      />
      {/* Bottom-Right translucent mint segment */}
      <Path
        d="M 159.6 88 A 44 44 0 0 1 118 129.9"
        stroke={frostSeg2}
        strokeWidth="17"
        strokeLinecap="butt"
      />
      {/* Bottom-Left dark forest segment */}
      <Path
        d="M 114 129.9 A 44 44 0 0 1 73.2 79"
        stroke="url(#segDeep)"
        strokeWidth="17"
        strokeLinecap="butt"
      />

      {/* Rising Bars on Bottom-Right */}
      <Rect x="128" y="106" width="12" height="32" rx="3" fill="url(#barGold)" />
      <Rect x="145" y="92" width="12" height="46" rx="3" fill="url(#barGreen1)" />
      <Rect x="162" y="74" width="12" height="64" rx="3" fill="url(#barGreen2)" />
      <Rect x="179" y="54" width="12" height="84" rx="3" fill="url(#barGreen2)" />

      {/* Warm Gold Secondary Growth Line */}
      <Polyline
        points="42,136 86,112 118,120 156,74 196,38"
        stroke="#EAB308"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="196" cy="38" r="3.2" fill="#F59E0B" />

      {/* Primary Emerald Growth Arrow */}
      <Polyline
        points="62,126 98,96 120,104 186,28"
        stroke={arrowStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polygon points="190,23 179,27 187,34" fill={arrowStroke} />
      <Circle cx="98" cy="96" r="4" fill={nodeFill} />
      <Circle cx="120" cy="104" r="4" fill={nodeFill} />

      {/* Gold Coin Glow + 3D Coin with House/Vault Emblem */}
      <Circle cx="154" cy="46" r="30" fill="url(#coinGlow)" />
      <G>
        <Circle cx="154" cy="46" r="19" fill="url(#coinRim)" />
        <Circle cx="154" cy="46" r="15.5" fill="url(#coinFace)" stroke="#FEF9C3" strokeWidth="1" />
        {/* House / Vault icon inside coin */}
        <Path
          d="M146.5 46L154 39.5L161.5 46"
          stroke="#92400E"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M148.5 45.5V52.5H159.5V45.5"
          fill="rgba(146, 64, 14, 0.16)"
          stroke="#92400E"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>

      {/* Subtle Decorative Accents */}
      <Polygon points="56,36 59,40 56,44 53,40" fill="#F59E0B" opacity={0.7} />
      <Circle cx="204" cy="64" r="2.2" fill={arrowStroke} opacity={0.45} />
      <Circle cx="36" cy="68" r="2" fill="#10B981" opacity={0.4} />
    </Svg>
  );
};
