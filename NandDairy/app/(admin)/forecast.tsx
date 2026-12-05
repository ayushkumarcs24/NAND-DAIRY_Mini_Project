import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Card, Empty, Loading, Notice, Page, Segmented, Stats, Table, Tabs, s } from '../../components/ui';
import Chart from '../../components/Chart';
import ForecastStudy from '../../components/ForecastStudy';
import { errMsg, fmtDate, num } from '../../utils/format';

type View_ = 'milk' | 'demand' | 'price';
const INFO: Record<View_, { unit: string; dp: number; from: string; total: string }> = {
  milk: { unit: 'L', dp: 0, from: 'the milk entries recorded at the samitis', total: 'Expected collection' },
  demand: { unit: 'L', dp: 0, from: 'distributor orders, counted as litres of milk', total: 'Milk needed for orders' },
  price: { unit: '₹/L', dp: 2, from: 'the fat and SNF results of each entry', total: 'Average price' },
};

export default function Forecasts() {
  const [mode, setMode] = useState<'live' | 'study'>('live');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<View_>('milk');
  const [days, setDays] = useState(7);

  useEffect(() => {
    api.get('/forecast/live').then(r => setData(r.data))
      .catch(e => setError(errMsg(e, 'Could not load the forecast. The server may need to be updated.')));
  }, []);

  const top = <Segmented value={mode} onChange={setMode} options={[
    { value: 'live', label: 'From your records' }, { value: 'study', label: 'Earlier study' },
  ]} />;
  if (mode === 'study') return <ForecastStudy top={top} />;

  const shell = (children: React.ReactNode) => <Page title="Forecasts">{top}{children}</Page>;
  if (error) return shell(<Card><Empty text={error} /></Card>);
  if (!data) return shell(<Loading />);

  const info = INFO[view];
  const m = data[view];
  const tabs = <Tabs value={view} onChange={setView} options={[
    { value: 'milk', label: 'Milk supply' }, { value: 'demand', label: 'Product demand' }, { value: 'price', label: 'Milk price' },
  ]} />;
  if (!m) return shell(<>{tabs}<Card><Empty text={`At least 14 days of records are needed. This forecast uses ${info.from}.`} /></Card></>);

  const next: number[] = m.future[m.best_method].slice(0, days);
  const dates: string[] = m.future_dates.slice(0, days);
  const total = next.reduce((a, b) => a + b, 0);
  const value = (v: number) => view === 'price' ? `₹${num(v, 2)}` : `${num(v)} L`;
  const past: number[] = m.history.values.slice(-45);
  // SARIMAX models first, then the simple methods they are compared with
  const methods = Object.keys(m.metrics).sort((a, b) => Number(b.startsWith('SARIMAX')) - Number(a.startsWith('SARIMAX')) || a.length - b.length);
  const about = m.model_run
    ? `${m.best_method} is used above, run on ${fmtDate(m.model_run)}.${m.simple_best ? ` On this data the ${m.simple_best} had a smaller error.` : ''} Lower is better.`
    : `${m.best_method} had the smallest error, so it is used above. Lower is better.`;

  return shell(
    <>
      {tabs}
      <Segmented value={days} onChange={setDays} options={[{ value: 7, label: 'Next 7 days' }, { value: 14, label: 'Next 14 days' }]} />
      {m.stale_days > 2 && <Notice text={`The latest complete record is from ${fmtDate(m.last_data_date)}. Enter the missing days for a better forecast.`} />}
      <Stats items={[
        { label: `${info.total}, ${days} days`, value: view === 'price' ? value(total / days) : value(total) },
        { label: `Next day (${fmtDate(dates[0], false)})`, value: value(next[0]) },
        view === 'demand'   // orders have very small days, where a percentage error is misleading
          ? { label: 'Typical error (MAE)', value: `${num(m.metrics[m.best_method].MAE)} L a day`, hint: `Tested on the last ${m.test_days} days` }
          : { label: 'Typical error (MAPE)', value: `${m.metrics[m.best_method].MAPE}%`, hint: `Tested on the last ${m.test_days} days` },
        { label: 'Days of records used', value: num(m.days_used), hint: `Up to ${fmtDate(m.last_data_date)}` },
      ]} />

      {!m.model_run && <Notice text="SARIMAX and XGBoost have not been run on the latest records, so a simpler method is shown. Run ml/live_forecast.py." />}
      {view === 'demand' && m.metrics[m.best_method].MAE > 0.5 * (total / days) && (
        <Notice text="Orders change a lot from day to day, so treat this demand forecast as rough." />
      )}

      <Card title="Recorded and predicted" description={`${m.model_run ? `${m.best_method} forecast` : 'Worked out now'} from ${info.from}`}>
        <Chart unit={info.unit} dp={info.dp} dates={[...m.history.dates.slice(-45), ...dates]} series={[
          { name: 'Recorded', color: C.text, values: [...past, ...dates.map(() => null)] },
          { name: 'Predicted', color: C.primary, dashed: true, values: [...Array(past.length - 1).fill(null), past[past.length - 1], ...next] },
        ]} />
      </Card>

      {view === 'demand' && (
        <Card title="Packs expected in the next 7 days" description={`Each product's share of the last ${data.orderDays} days of orders, adjusted by the forecast`} flush>
          <Table rows={data.products as any[]} columns={[
            { title: 'Product', flex: 2, render: p => <Text style={s.strong}>{p.name}</Text> },
            { title: 'Packs a day', right: true, render: p => p.perDay },
            { title: 'Packs in 7 days', right: true, render: p => num(p.week) },
            { title: 'Milk needed', right: true, render: p => `${num(p.milk)} L` },
          ]} />
        </Card>
      )}

      <Card title="Method comparison" description={about} flush>
        <Table rows={methods} selected={methods.indexOf(m.best_method)} minWidth={440} columns={[
          { title: 'Method', flex: 2, render: k => <Text style={s.strong}>{k}</Text> },
          { title: 'MAE', right: true, render: k => m.metrics[k].MAE },
          { title: 'RMSE', right: true, render: k => m.metrics[k].RMSE },
          { title: 'MAPE %', right: true, render: k => m.metrics[k].MAPE },
        ]} />
      </Card>
    </>
  );
}
