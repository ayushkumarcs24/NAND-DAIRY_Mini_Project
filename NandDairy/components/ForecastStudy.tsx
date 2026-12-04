import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../services/api';
import { C } from '../constants/Theme';
import { Button, Card, Empty, Loading, Notice, Page, Row, Segmented, Select, Stats, Table, Tabs, s } from './ui';
import { Download } from './icons';
import Chart from './Chart';
import { downloadCsv, errMsg, fmtDate, money, num } from '../utils/format';

type Model = {
  data_note: string; unit: string; dp: number; last_data_date: string; assumption: string;
  best_method: string; test_days: number; metrics: Record<string, { MAE: number; RMSE: number; MAPE: number }>;
  history: { dates: string[]; values: number[] };
  future_dates: string[]; future: Record<string, number[]>; backtest: Record<string, number[]>;
};

// Distributor rate per unit, taken from the rate chart, to estimate sales value
const RATE: Record<string, [number, string]> = {
  Milk: [58, 'Standard Milk 1 L'], Curd: [104, 'Dahi 1 kg'], Paneer: [400, 'Paneer 500 g, two packs'], Ghee: [650, 'Ghee 1 L'],
};
const METHOD_COLOR: Record<string, string> = {
  'SARIMAX': C.primary, 'SARIMAX + XGBoost': C.teal, '7-day average': C.gold, 'Last week repeated': C.grey,
};

export default function ForecastStudy({ top }: { top?: React.ReactNode }) {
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
      .catch(e => setError(errMsg(e, 'Could not load the forecasts. The server may need to be updated.')));
  }, []);

  const title = 'Forecasts';
  if (error) return <Page title={title}>{top}<Card><Empty text={error} /></Card></Page>;
  if (!data) return <Page title={title}>{top}<Loading /></Page>;

  const m: Model = view === 'milk' ? { ...data.milk, unit: 'L', dp: 0 }
    : view === 'price' ? { ...data.price, unit: '₹/L', dp: 2 }
    : { ...data.sales.products[product], data_note: data.sales.data_note, dp: 0 };
  const methods = Object.keys(m.metrics);
  const method = chosen && m.metrics[chosen] ? chosen : m.best_method;

  const next = m.future[method].slice(0, days);
  const dates = m.future_dates.slice(0, days);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const total = next.reduce((a, b) => a + b, 0);
  const change = (avg(next) / avg(m.history.values.slice(-days)) - 1) * 100;

  const past = m.history.values.slice(-range);
  const pastDates = m.history.dates.slice(-range);
  const gap = Array(past.length - 1).fill(null);

  const value = (v: number) => view === 'price' ? `₹${num(v, 2)}` : `${num(v)} ${m.unit}`;

  const stats = [
    { label: `${fmtDate(dates[0], false)} (first day)`, value: value(next[0]) },
    { label: `Daily average, ${days} days`, value: value(avg(next)),
      hint: `${change >= 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}% against the last ${days} recorded days` },
    view === 'milk'
      ? { label: `Total collection, ${days} days`, value: `${num(total)} L`,
          hint: `About ${money(Math.round(next.reduce((a, q, i) => a + q * data.price.future[data.price.best_method][i], 0)))} payable at the predicted price` }
      : view === 'price'
        ? { label: 'Highest price', value: `₹${num(Math.max(...next), 2)}`, hint: `Lowest ₹${num(Math.min(...next), 2)} per litre` }
        : { label: `Sales value, ${days} days`, value: money(Math.round(total * (RATE[product]?.[0] || 0))),
            hint: `At ₹${RATE[product]?.[0]} (${RATE[product]?.[1]})` },
    { label: 'Typical error (MAPE)', value: `${m.metrics[method].MAPE}%`, hint: 'On days the model had not seen' },
  ];

  return (
    <Page title={title}
      action={<Button kind="secondary" icon={Download} label="Export CSV"
        onPress={() => downloadCsv(`forecast_${view === 'sales' ? product : view}.csv`,
          [['Date', `Predicted (${m.unit})`, 'Method'], ...dates.map((d, i) => [d, next[i], method])])} />}>
      {top}
      <Tabs value={view} onChange={v => { setView(v); setChosen(null); }} options={[
        { value: 'milk', label: 'Milk quantity' }, { value: 'price', label: 'Milk price' }, { value: 'sales', label: 'Product sales' },
      ]} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Row style={{ alignItems: 'flex-end' }}>
          {view === 'sales' && (
            <Select label="Product" width={160} value={product} onChange={v => { setProduct(v); setChosen(null); }}
              options={Object.keys(data.sales.products).map(p => ({ value: p, label: p }))} />
          )}
          <Select label="Method" width={260} value={method} onChange={setChosen}
            options={methods.map(k => ({ value: k, label: k === m.best_method ? `${k} (most accurate)` : k }))} />
        </Row>
        <Segmented value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 14, label: '14 days' }]} />
      </Row>
      <Notice tone={view === 'sales' && data.sales.simulated ? 'warning' : 'neutral'}
        text={`${m.data_note} Records end on ${fmtDate(m.last_data_date)}, so the prediction starts on the next day.`} />
      <Stats items={stats} />

      <Card title="Recorded and predicted"
        right={<Segmented value={range} onChange={setRange} options={[{ value: 30, label: '30 days' }, { value: 60, label: '60 days' }, { value: 180, label: '180 days' }]} />}>
        <Chart unit={m.unit} dp={m.dp} dates={[...pastDates, ...dates]} series={[
          { name: 'Recorded', color: C.text, values: [...past, ...dates.map(() => null)] },
          { name: 'Predicted', color: METHOD_COLOR[method], dashed: true, values: [...gap, past[past.length - 1], ...next] },
        ]} />
      </Card>

      <Card title="Accuracy test" description={`${method} against what actually happened in the last ${m.test_days} days`}>
        <Chart unit={m.unit} dp={m.dp} dates={m.history.dates.slice(-m.test_days)} series={[
          { name: 'Actual', color: C.text, values: m.history.values.slice(-m.test_days) },
          { name: method, color: METHOD_COLOR[method], values: m.backtest[method] },
        ]} />
      </Card>

      <Card title="Method comparison" description="Lower is better. Select a row to use that method." flush>
        <Table rows={methods} selected={methods.indexOf(method)} onRow={k => setChosen(k)} minWidth={440} columns={[
          { title: 'Method', flex: 2, render: k => <Text style={s.strong}>{k}</Text> },
          { title: 'MAE', right: true, render: k => m.metrics[k].MAE },
          { title: 'RMSE', right: true, render: k => m.metrics[k].RMSE },
          { title: 'MAPE %', right: true, render: k => m.metrics[k].MAPE },
        ]} />
      </Card>

      <Card title="Daily values" description={m.assumption} flush>
        <Table rows={dates.map((date, i) => ({ date, v: next[i] }))} columns={[
          { title: 'Date', flex: 2, render: r => fmtDate(r.date) },
          { title: 'Predicted', right: true, render: r => value(r.v) },
        ]} />
      </Card>
    </Page>
  );
}
