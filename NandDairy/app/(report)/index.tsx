import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { Button, Card, Column, Loading, Page, Row, Segmented, Select, Stats, Table, Tabs, s, useToast } from '../../components/ui';
import { Download, Left, Right } from '../../components/icons';
import { addDays, downloadCsv, fmtDate, localISO, money, num } from '../../utils/format';

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState<'daily' | 'bill'>('daily');
  const [date, setDate] = useState<string | null>(null);
  const [latest, setLatest] = useState(localISO());
  const [samitis, setSamitis] = useState<any[]>([]);
  const [samiti, setSamiti] = useState<number | null>(null);
  const [span, setSpan] = useState(30);
  const [result, setResult] = useState<{ tab: string; rows: any[] } | null>(null);

  useEffect(() => {
    api.get('/samitis').then(r => { setSamitis(r.data); setSamiti(r.data[0]?.id ?? null); }).catch(() => {});
    // start at the latest day that has records
    api.get('/reports/summary').then(r => { setDate(r.data.period.to); setLatest(r.data.period.to); })
      .catch(() => setDate(localISO()));
  }, []);

  useEffect(() => {
    if (!date || (tab === 'bill' && !samiti)) return;
    let stale = false;
    setResult(null);
    const url = tab === 'daily' ? `/reports/daily?date=${date}`
      : `/reports/bill?samiti_id=${samiti}&from_date=${addDays(date, 1 - span)}&to_date=${date}`;
    api.get(url).then(r => { if (!stale) setResult({ tab, rows: r.data }); })
      .catch(() => { if (!stale) { setResult({ tab, rows: [] }); toast('Could not load the report', true); } });
    return () => { stale = true; };
  }, [tab, date, samiti, span]);

  if (!date) return <Page title="Reports"><Loading /></Page>;

  const daily = tab === 'daily';
  const data = result?.tab === tab ? result.rows : [];
  const milk = data.reduce((a, r) => a + Number(daily ? r.total_milk : r.milk), 0);
  const amount = data.reduce((a, r) => a + Number(daily ? r.total_amount : r.amount), 0);
  const chosen = samitis.find(x => x.id === samiti);
  const dec = (v: any) => v === null ? '–' : Number(v).toFixed(2);

  const columns: Column<any>[] = daily ? [
    { title: 'Samiti', flex: 1.8, render: r => <Text style={s.strong}>{r.samiti_name}</Text> },
    { title: 'Litres', right: true, render: r => num(r.total_milk, 1) },
    { title: 'Fat', right: true, render: r => dec(r.avg_fat) },
    { title: 'SNF', right: true, render: r => dec(r.avg_snf) },
    { title: 'Amount', right: true, render: r => money(r.total_amount) },
  ] : [
    { title: 'Date', flex: 1.2, render: r => fmtDate(String(r.date), false) },
    { title: 'Litres', right: true, render: r => num(r.milk, 1) },
    { title: 'Fat', right: true, render: r => dec(r.fat) },
    { title: 'SNF', right: true, render: r => dec(r.snf) },
    { title: 'Rate', right: true, render: r => dec(r.rate) },
    { title: 'Amount', right: true, render: r => money(r.amount) },
  ];

  const csv = () => downloadCsv(`${daily ? 'daily' : `bill_${chosen?.name}`}_${date}.csv`, [
    columns.map(c => c.title),
    ...data.map(r => daily
      ? [r.samiti_name, r.total_milk, r.avg_fat ?? '', r.avg_snf ?? '', r.total_amount]
      : [String(r.date).slice(0, 10), r.milk, r.fat, r.snf, r.rate, r.amount]),
  ]);

  return (
    <Page title="Reports"
      action={<Button kind="secondary" icon={Download} label="Export CSV" disabled={!data.length} onPress={csv} />}>
      <Tabs value={tab} onChange={setTab} options={[{ value: 'daily', label: 'Daily report' }, { value: 'bill', label: 'Samiti bill' }]} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Row>
          <Button kind="secondary" icon={Left} a11y="Earlier day" onPress={() => setDate(addDays(date, -1))} />
          <Text style={[s.cardTitle, { minWidth: 110, textAlign: 'center' }]}>{fmtDate(date)}</Text>
          <Button kind="secondary" icon={Right} a11y="Later day" disabled={date >= localISO()} onPress={() => setDate(addDays(date, 1))} />
          <Button kind="ghost" label="Latest records" onPress={() => setDate(latest)} />
        </Row>
        {!daily && (
          <Row style={{ alignItems: 'flex-end' }}>
            <Select label="Samiti" width={220} value={samiti} onChange={setSamiti}
              options={samitis.map(x => ({ value: x.id as number, label: x.name }))} />
            <Segmented value={span} onChange={setSpan} options={[{ value: 10, label: '10 days' }, { value: 15, label: '15 days' }, { value: 30, label: '30 days' }]} />
          </Row>
        )}
      </Row>
      <Stats items={[
        { label: 'Total milk', value: `${num(milk, 1)} L` },
        { label: 'Total amount', value: money(Math.round(amount * 100) / 100) },
        { label: daily ? 'Samitis' : 'Entries', value: String(data.length) },
      ]} />
      <Card title={daily ? 'Samiti-wise collection' : `Bill: ${chosen?.name ?? ''}`}
        description={daily ? undefined : `Up to ${fmtDate(date)}, last ${span} days`} flush>
        {!result ? <Loading /> : <Table rows={data} columns={columns} minWidth={560} empty="No records for this selection." />}
      </Card>
    </Page>
  );
}
