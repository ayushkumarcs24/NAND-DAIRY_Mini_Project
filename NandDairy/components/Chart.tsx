import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { C } from '../constants/Theme';
import { fmtDate, num } from '../utils/format';

export type Series = { name: string; color: string; values: (number | null)[]; dashed?: boolean };

// Line chart. Move the mouse over it (or tap) to read the values of a day.
export default function Chart({ dates, series, dp = 0, unit = '', height = 220 }: {
  dates: string[]; series: Series[]; dp?: number; unit?: string; height?: number;
}) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const all = series.flatMap(x => x.values).filter((v): v is number => v !== null);
  if (!all.length) return null;
  let min = Math.min(...all), max = Math.max(...all);
  const pad = (max - min) * 0.1 || Math.abs(max) * 0.1 || 1;
  min = Math.max(0, min - pad); max += pad;

  const left = 52, right = 8, top = 8, bottom = 22;
  const w = Math.max(width - left - right, 1), h = height - top - bottom;
  const n = dates.length;
  const x = (i: number) => left + (n === 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => top + h - ((v - min) / (max - min)) * h;
  const path = (values: (number | null)[]) => {
    let pen = false;
    return values.map((v, i) => {
      if (v === null) { pen = false; return ''; }
      const cmd = `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      pen = true;
      return cmd;
    }).join('');
  };
  const pick = (e: any) => {
    const ne = e.nativeEvent;
    const px = ne.offsetX ?? ne.locationX;
    if (px === undefined) return;
    setAt(Math.max(0, Math.min(n - 1, Math.round(((px - left) / w) * (n - 1)))));
  };
  const shown = at !== null && at < n ? at : n - 1;

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
        <Text style={{ color: C.text, fontWeight: '600', fontSize: 13 }}>{fmtDate(dates[shown])}</Text>
        {series.map(sr => (
          <View key={sr.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 3, backgroundColor: sr.color }} />
            <Text style={{ color: C.muted, fontSize: 12 }}>
              {sr.name}: <Text style={{ color: C.text, fontWeight: '600' }}>
                {sr.values[shown] === null || sr.values[shown] === undefined ? '–' : unit.startsWith('₹') ? `₹${num(sr.values[shown]!, dp)}${unit.slice(1)}` : `${num(sr.values[shown]!, dp)} ${unit}`}
              </Text>
            </Text>
          </View>
        ))}
      </View>
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 && (
          <>
            <Svg width={width} height={height}>
              {[0, 0.25, 0.5, 0.75, 1].map(f => {
                const v = min + (max - min) * f;
                return (
                  <React.Fragment key={f}>
                    <Line x1={left} x2={width - right} y1={y(v)} y2={y(v)} stroke={C.soft} strokeWidth={1} />
                    <SvgText x={left - 8} y={y(v) + 4} fontSize={11} fill={C.muted} textAnchor="end">{num(v, dp)}</SvgText>
                  </React.Fragment>
                );
              })}
              {[...new Set(n < 3 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1])].map(i => (
                <SvgText key={i} x={x(i)} y={height - 6} fontSize={11} fill={C.faint}
                  textAnchor={n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{fmtDate(dates[i], false)}</SvgText>
              ))}
              <Line x1={x(shown)} x2={x(shown)} y1={top} y2={top + h} stroke={C.border} strokeWidth={1} />
              {series.map(sr => (
                <Path key={sr.name} d={path(sr.values)} fill="none" stroke={sr.color} strokeWidth={2}
                  strokeDasharray={sr.dashed ? '6 4' : undefined} />
              ))}
              {series.map(sr => sr.values[shown] === null || sr.values[shown] === undefined ? null
                : <Circle key={sr.name} cx={x(shown)} cy={y(sr.values[shown]!)} r={4} fill={sr.color} />)}
              {n === 1 && series.map(sr => sr.values[0] === null ? null
                : <Circle key={`p${sr.name}`} cx={x(0)} cy={y(sr.values[0]!)} r={5} fill={sr.color} />)}
            </Svg>
            <Pressable accessibilityLabel="Chart: move over it to read values" onPressIn={pick}
              {...({ onPointerMove: pick } as any)}
              style={{ position: 'absolute', left: 0, top: 0, width, height }} />
          </>
        )}
      </View>
    </View>
  );
}

export function Bars({ rows, format }: { rows: { name: string; value: number }[]; format: (v: number) => string }) {
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <View style={{ gap: 12 }}>
      {rows.map(r => (
        <View key={r.name} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: C.text, fontSize: 13, flexShrink: 1 }}>{r.name}</Text>
            <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }}>{format(r.value)}</Text>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.soft }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.primary, width: `${(r.value / max) * 100}%` }} />
          </View>
        </View>
      ))}
    </View>
  );
}
