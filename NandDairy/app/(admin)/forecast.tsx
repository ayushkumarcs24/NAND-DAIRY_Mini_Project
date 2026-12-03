import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Badge, Card, Chips, Empty, Loading, Page, Row, Stat, Table, s } from '../../components/ui';
import Chart from '../../components/Chart';
import { downloadCsv, errMsg, fmtDate, money, num } from '../../utils/format';
import { Button } from '../../components/ui';

type Model = {
  data_note: string; unit: string; dp: number; last_data_date: string; assumption: string;
  best_method: string; test_days: number; metrics: Record<string, { MAE: number; RMSE: number; MAPE: number }>;
  history: { dates: string[]; values: number[] };
  future_dates: string[]; future: Record<string, number[]>; backtest: Record<string, number[]>;
};

// Distributor rate per unit, taken from the rate chart, to estimate sales value
const RATE: Record<string, [number, string]> = {
  Milk: [58, 'Standard Milk 1 L'], Curd: [104, 'Dahi 1 kg'], Paneer: [400, 'Paneer 500 g × 2'], Ghee: [650, 'Ghee 1 L'],
};
const METHOD_COLOR: Record<string, string> = {
  'SARIMAX': C.primary, 'SARIMAX + XGBoost': C.teal, '7-day average': C.gold, 'Last week repeated': '#8A817C',
};

export default function Forecasts() {
  const [data, setData] = useState<{ milk: any; price: any; sales: any } | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<'milk' | 'price' | 'sales'>('milk');
  const [product, setProduct] = useState('Milk');
  const [days, setDays] = useState(14);
  const [range, setRange] = useState(60);
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.get('/forecast'), api.get('/forecast/price'), api.get('/forecast/sales')])
      .then(([milk, price, sales]) => setData({ milk: milk.data, price: price.data, sales: sales.data }))
      .catch(e => setError(errMsg(e, 'Could not load the forecasts.')));
  }, []);

  const title = 'Forecasts';
  if (error) return <Page title={title}><Empty icon="alert-circle-outline" text={error} /></Page>;
  if (!data) return <Page title={title}><Loading /></Page>;

  const m: Model = view === 'milk' ? { ...data.milk, unit: 'L', dp: 0 }
    : view === 'price' ? { ...data.price, unit: '₹/L', dp: 2 }
    : { ...data.sales.products[product], data_note: data.sales.data_note, dp: 0 };
  const method = chosen && m.metrics[chosen] ? chosen : m.best_method;

  const next = m.future[method].slice(0, days);
  const dates = m.future_dates.slice(0, days);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const total = next.reduce((a, b) => a + b, 0);
  const change = (avg(next) / avg(m.history.values.slice(-days)) - 1) * 100;

  const past = m.history.values.slice(-range);
  const pastDates = m.history.dates.slice(-range);
  const gap = Array(past.length - 1).fill(null);
  const testDates = m.history.dates.slice(-m.test_days);

  const value = (v: number) => view === 'price' ? `₹${num(v, 2)}` : `${num(v)} ${m.unit}`;

  return (
    <Page title={title} subtitle="Predictions of milk quantity, milk price and product sales. Only the admin can see this page.">
      <Chips value={view} onChange={v => { setView(v); setChosen(null); }} options={[
        { value: 'milk', label: 'Milk quantity' }, { value: 'price', label: 'Milk price' }, { value: 'sales', label: 'Product sales' },
      ]} />
      {view === 'sales' && (
        <Chips value={product} onChange={v => { setProduct(v); setChosen(null); }}
          options={Object.keys(data.sales.products).map(p => ({ value: p, label: p }))} />
      )}
      <Row>
        {view === 'sales' && data.sales.simulated && <Badge tone="warning" label="Simulated sales data" />}
        <Text style={[s.hint, { flexShrink: 1 }]}>
          {m.data_note} The records end on {fmtDate(m.last_data_date)}, so the prediction starts the next day.
        </Text>
      </Row>

      <Row style={{ justifyContent: 'space-between' }}>
        <Chips value={days} onChange={setDays} options={[{ value: 7, label: 'Next 7 days' }, { value: 14, label: 'Next 14 days' }]} />
        <Chips value={method} onChange={setChosen}
          options={Object.keys(m.metrics).map(k => ({ value: k, label: k === m.best_method ? `${k} (best)` : k }))} />
      </Row>

      <Row style={{ alignItems: 'stretch' }}>
        <Stat label={`First day, ${fmtDate(dates[0], false)}`} value={value(next[0])} icon="calendar-arrow-right" />
        <Stat label={`Average a day, ${days} days`} value={value(avg(next))}
          hint={`${change >= 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(1)}% against the last ${days} recorded days`} icon="chart-line" />
        {view === 'milk' && (
          <Stat label={`Expected collection, ${days} days`} value={`${num(total)} L`}
            hint={`About ${money(Math.round(next.reduce((a, q, i) => a + q * data.price.future[data.price.best_method][i], 0)))} to pay samitis at the predicted price`} icon="water" />
        )}
        {view === 'price' && (
          <Stat label="Highest and lowest" value={`₹${num(Math.max(...next), 2)}`} hint={`Lowest ₹${num(Math.min(...next), 2)} per litre`} icon="currency-inr" />
        )}
        {view === 'sales' && RATE[product] && (
          <Stat label={`Expected sales value, ${days} days`} value={money(Math.round(total * RATE[product][0]))}
            hint={`At ₹${RATE[product][0]} (${RATE[product][1]} rate)`} icon="currency-inr" />
        )}
        <Stat label="Typical error of this method" value={`${m.metrics[method].MAPE}%`} hint="Measured on days the model had not seen" icon="target" />
      </Row>

      <Card title="Recorded values and prediction"
        right={<Chips value={range} onChange={setRange} options={[{ value: 30, label: '30 days' }, { value: 60, label: '60 days' }, { value: 180, label: '180 days' }]} />}>
        <Chart unit={m.unit} dp={m.dp} dates={[...pastDates, ...dates]} series={[
          { name: 'Recorded', color: C.text, values: [...past, ...dates.map(() => null)] },
          { name: 'Predicted', color: METHOD_COLOR[method], dashed: true, values: [...gap, past[past.length - 1], ...next] },
        ]} />
      </Card>

      <Card title={`Test: last ${m.test_days} days`}>
        <Text style={s.hint}>How close {method} came to what actually happened.</Text>
        <Chart unit={m.unit} dp={m.dp} dates={testDates} series={[
          { name: 'Actual', color: C.text, values: m.history.values.slice(-m.test_days) },
          { name: method, color: METHOD_COLOR[method], values: m.backtest[method] },
        ]} />
      </Card>

      <Card title="Compare methods">
        <Text style={s.hint}>Lower is better. Select a row to show that method above.</Text>
        <Table head={['Method', 'MAE', 'RMSE', 'MAPE %']}
          rows={Object.entries(m.metrics).map(([k, v]) => [k, v.MAE, v.RMSE, v.MAPE])}
          selected={Object.keys(m.metrics).indexOf(method)}
          onRow={i => setChosen(Object.keys(m.metrics)[i])} />
      </Card>

      <Card title="Day by day" right={
        <Button small kind="ghost" icon="download" label="Download CSV"
          onPress={() => downloadCsv(`forecast_${view === 'sales' ? product : view}.csv`,
            [['Date', `Predicted (${m.unit})`, 'Method'], ...dates.map((d, i) => [d, next[i], method])])} />
      }>
        <Table head={['Date', 'Predicted']} rows={dates.map((d, i) => [fmtDate(d), value(next[i])])} />
        <Text style={s.hint}>{m.assumption}</Text>
      </Card>
    </Page>
  );
}
