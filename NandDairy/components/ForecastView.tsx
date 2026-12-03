import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import api from '../services/api';
import { C } from '../constants/Theme';

type Point = { date: string; actual: number; predicted: number };

export default function ForecastView({ onBack }: { onBack?: () => void }) {
  const [mode, setMode] = useState<'collection' | 'sales'>('collection');
  const [collection, setCollection] = useState<any>(null);
  const [sales, setSales] = useState<any>(null);
  const [product, setProduct] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fail = (e: any) => setError(e.response?.data?.error || 'Could not load the forecast.');
    api.get('/forecast').then(r => setCollection(r.data)).catch(fail);
    api.get('/forecast/sales').then(r => { setSales(r.data); setProduct(Object.keys(r.data.products)[0]); }).catch(fail);
  }, []);

  if (error) return <Text style={s.note}>{error}</Text>;
  const data = mode === 'collection' ? collection
    : sales && { ...sales.products[product], data_note: sales.data_note };
  const unit = mode === 'collection' ? 'L' : data?.unit;

  if (!collection || !sales) return <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />;

  const points: Point[] = data.backtest;
  const all = points.flatMap(p => [p.actual, p.predicted]);
  const min = Math.min(...all), max = Math.max(...all);
  const line = (key: 'actual' | 'predicted') => points
    .map((p, i) => `${(i / (points.length - 1)) * 300},${140 - ((p[key] - min) / (max - min || 1)) * 130 - 5}`)
    .join(' ');

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      {onBack && <TouchableOpacity onPress={onBack}><Text style={s.back}>‹ Back</Text></TouchableOpacity>}
      <Text style={s.title}>Forecast</Text>
      <View style={s.chips}>
        {(['collection', 'sales'] as const).map(m => (
          <TouchableOpacity key={m} style={[s.chip, mode === m && s.chipOn]} onPress={() => setMode(m)}>
            <Text style={[s.chipTxt, mode === m && s.chipTxtOn]}>{m === 'collection' ? 'Milk collection' : 'Product sales'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {mode === 'sales' && (
        <View style={s.chips}>
          {Object.keys(sales.products).map(p => (
            <TouchableOpacity key={p} style={[s.chip, product === p && s.chipOn]} onPress={() => setProduct(p)}>
              <Text style={[s.chipTxt, product === p && s.chipTxtOn]}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
      <Text style={s.note}>{data.data_note}</Text>

      <View style={s.card}>
        <Text style={s.head}>Last {data.test_days} days: actual and predicted ({unit}/day)</Text>
        <Svg width="100%" height={180} viewBox="0 0 300 140" preserveAspectRatio="none">
          <Polyline points={line('actual')} fill="none" stroke={C.textPri} strokeWidth={1.5} />
          <Polyline points={line('predicted')} fill="none" stroke={C.coral} strokeWidth={1.5} />
        </Svg>
        <Text style={s.note}>Black: actual. Orange: {data.best_method}. Range {Math.round(min)} to {Math.round(max)} {unit}.</Text>
      </View>

      <View style={s.card}>
        <Text style={s.head}>Accuracy on unseen days (lower is better)</Text>
        <View style={s.row}><Text style={[s.cell, s.name]}>Method</Text><Text style={s.cell}>MAE</Text><Text style={s.cell}>RMSE</Text><Text style={s.cell}>MAPE %</Text></View>
        {Object.entries<any>(data.metrics).map(([name, m]) => (
          <View key={name} style={s.row}>
            <Text style={[s.cell, s.name, name === data.best_method && s.best]}>{name}</Text>
            <Text style={s.cell}>{m.MAE}</Text><Text style={s.cell}>{m.RMSE}</Text><Text style={s.cell}>{m.MAPE}</Text>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.head}>Next {data.horizon_days} days after {data.last_data_date}</Text>
        {data.forecast.map((f: any) => (
          <View key={f.date} style={s.row}>
            <Text style={[s.cell, s.name]}>{f.date}</Text><Text style={s.cell}>{f.value} {unit}</Text>
          </View>
        ))}
        <Text style={s.note}>{data.assumption}</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  back: { color: C.primary, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: C.textPri },
  note: { color: C.textSec, fontSize: 12, marginVertical: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: C.surface },
  chipOn: { backgroundColor: C.primary },
  chipTxt: { color: C.textPri, fontWeight: '600', fontSize: 13 },
  chipTxtOn: { color: '#fff' },
  card: { backgroundColor: C.white, borderRadius: 14, padding: 14, marginTop: 12 },
  head: { fontWeight: '700', color: C.textPri, marginBottom: 8 },
  row: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: C.surface },
  cell: { flex: 1, color: C.textPri, fontSize: 13, textAlign: 'right' },
  name: { flex: 2, textAlign: 'left' },
  best: { fontWeight: '800' },
});
