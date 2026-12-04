import React from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

// Anmol packs, drawn for this website: milk pouch, dahi cup, paneer pack and ghee jar.
// Every pack carries the same brand block, so the range looks like one family.
export type PackKind = 'milk' | 'dahi' | 'paneer' | 'ghee';
type Props = {
  kind: PackKind; width: number; colour: string; deep: string; hindi: string; name: string; size: string;
  /** Makes gradient names unique when the same pack is drawn twice on a page */
  uid: string;
};

const Brand = ({ top, deep, hindi, name, size }: { top: number; deep: string; hindi: string; name: string; size: string }) => (
  <G>
    <Path d={`M100 ${top} C100 ${top} 93 ${top + 8} 93 ${top + 12} a7 7 0 0 0 14 0 C107 ${top + 8} 100 ${top} 100 ${top} Z`} fill={deep} />
    <SvgText x={100} y={top + 53} fontSize={36} fontWeight="700" fill={deep} textAnchor="middle">अनमोल</SvgText>
    <SvgText x={100} y={top + 73} fontSize={18} fontWeight="700" fill={deep} textAnchor="middle">Anmol</SvgText>
    <Rect x={82} y={top + 81} width={36} height={1.5} fill={deep} opacity={0.4} />
    <SvgText x={100} y={top + 98} fontSize={13} fontWeight="700" fill="#1B1B1B" textAnchor="middle">{hindi}</SvgText>
    <SvgText x={100} y={top + 112} fontSize={11} fill="#1B1B1B" textAnchor="middle">{name}</SvgText>
    <SvgText x={100} y={top + 126} fontSize={10} fill="#55575C" textAnchor="middle">{size}</SvgText>
  </G>
);

// Short pressed lines on a heat-sealed edge
const seal = (x: number, y: number, w: number, h: number) =>
  Array.from({ length: Math.floor(w / 6) }, (_, i) => `M${x + 4 + i * 6} ${y + 2} v${h - 4}`).join(' ');

export default function Pack({ kind, width, colour, deep, hindi, name, size, uid }: Props) {
  const shade = `url(#shade-${uid})`;
  const brand = { deep, hindi, name, size };
  return (
    <Svg width={width} height={width * 1.35} viewBox="0 0 200 270" accessibilityLabel={`Anmol ${name} ${size} pack`}>
      <Defs>
        <LinearGradient id={`shade-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.16} />
          <Stop offset="0.2" stopColor="#fff" stopOpacity={0.28} />
          <Stop offset="0.42" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.8" stopColor="#000" stopOpacity={0.02} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.2} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={100} cy={260} rx={76} ry={7} fill="#000" opacity={0.2} />

      {kind === 'milk' && (
        <G>
          <Rect x={36} y={14} width={128} height={20} rx={2} fill={colour} />
          <Path d={seal(36, 14, 128, 20)} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
          <Path d="M36 32 H164 C178 92 180 178 168 242 H32 C20 178 22 92 36 32 Z" fill="#FCFCFA" />
          <Path d="M36 32 H164 C166 40 167 45 168 50 C130 38 74 60 32 50 C33 45 34 40 36 32 Z" fill={colour} />
          <Path d="M27 196 C62 176 100 214 173 188 C172 208 171 226 168 242 H32 C29 227 28 212 27 196 Z" fill={colour} />
          <Brand top={52} {...brand} />
          <SvgText x={100} y={229} fontSize={10} fontWeight="700" fill="#fff" textAnchor="middle">पाश्चुरीकृत  Pasteurised</SvgText>
          <Path d="M36 32 H164 C178 92 180 178 168 242 H32 C20 178 22 92 36 32 Z" fill={shade} />
          <Rect x={32} y={240} width={136} height={18} rx={2} fill={colour} />
          <Path d={seal(32, 240, 136, 18)} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
        </G>
      )}

      {kind === 'dahi' && (
        <G>
          <Path d="M30 90 H170 L156 250 Q155 258 146 258 H54 Q45 258 44 250 Z" fill="#FCFCFA" />
          <Path d="M41.9 227 H158.1 L156 250 Q155 258 146 258 H54 Q45 258 44 250 Z" fill={colour} />
          <Brand top={94} {...brand} />
          <SvgText x={100} y={244} fontSize={10} fontWeight="700" fill="#fff" textAnchor="middle">ताज़ा  Fresh</SvgText>
          <Path d="M30 90 H170 L156 250 Q155 258 146 258 H54 Q45 258 44 250 Z" fill={shade} />
          <Rect x={22} y={66} width={156} height={26} rx={9} fill={colour} />
          <Rect x={30} y={58} width={140} height={14} rx={7} fill={colour} />
          <Rect x={30} y={58} width={140} height={14} rx={7} fill="#fff" opacity={0.18} />
          <Rect x={22} y={66} width={156} height={26} rx={9} fill={shade} />
        </G>
      )}

      {kind === 'paneer' && (
        <G>
          <Rect x={26} y={20} width={148} height={238} rx={10} fill="#FCFCFA" />
          <Rect x={26} y={20} width={148} height={22} rx={6} fill={colour} />
          <Path d={seal(26, 22, 148, 18)} stroke="#fff" strokeOpacity={0.35} strokeWidth={2} />
          <Brand top={48} {...brand} />
          <Rect x={40} y={184} width={120} height={58} rx={12} fill={colour} />
          <Path d="M62 204 L86 194 L112 199 L112 224 L86 233 L62 227 Z" fill="#F6EDD3" />
          <Path d="M62 204 L86 209 L112 199 L86 194 Z" fill="#FFF9E8" />
          <Path d="M86 209 V233 L62 227 V204 Z" fill="#EADFBF" />
          <Path d="M104 214 L123 206 L143 210 L143 229 L123 236 L104 232 Z" fill="#F6EDD3" />
          <Path d="M104 214 L123 218 L143 210 L123 206 Z" fill="#FFF9E8" />
          <Path d="M123 218 V236 L104 232 V214 Z" fill="#EADFBF" />
          <Rect x={26} y={20} width={148} height={238} rx={10} fill={shade} />
        </G>
      )}

      {kind === 'ghee' && (
        <G>
          <Rect x={50} y={32} width={100} height={36} rx={8} fill={colour} />
          <Path d={seal(50, 40, 100, 24)} stroke="#000" strokeOpacity={0.14} strokeWidth={2} />
          <Rect x={58} y={66} width={84} height={14} fill="#E9A81C" />
          <Path d="M58 76 H142 C158 80 168 90 168 106 V240 Q168 258 148 258 H52 Q32 258 32 240 V106 C32 90 42 80 58 76 Z" fill="#F2BC35" />
          <Rect x={32} y={96} width={136} height={142} fill="#FFFCF2" />
          <Rect x={32} y={96} width={136} height={5} fill={colour} />
          <Rect x={32} y={233} width={136} height={5} fill={colour} />
          <Brand top={102} {...brand} />
          <Path d="M58 76 H142 C158 80 168 90 168 106 V240 Q168 258 148 258 H52 Q32 258 32 240 V106 C32 90 42 80 58 76 Z" fill={shade} />
          <Rect x={50} y={32} width={100} height={36} rx={8} fill={shade} />
        </G>
      )}
    </Svg>
  );
}
