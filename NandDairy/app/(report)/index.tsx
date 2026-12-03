import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Button, Card, Chips, Empty, Field, Loading, Page, Row, Stat, Table, s, useToast } from '../../components/ui';
import { addDays, downloadCsv, fmtDate, localISO, money, num } from '../../utils/format';
import { Text } from 'react-native';

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState<'daily' | 'bill'>('daily');
  const [date, setDate] = useState<string | null>(null);
  const [latest, setLatest] = useState(localISO());
  const [samitis, setSamitis] = useState<any[]>([]);
  const [samiti, setSamiti] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [span, setSpan] = useState(30);
  const [rows, setRows] = useState<any[] | null>(null);

  useEffect(() => {
    api.get('/samitis').then(r => { setSamitis(r.data); setSamiti(r.data[0]?.id ?? null); }).catch(() => {});
    // start at the latest day that has records
    api.get('/reports/summary').then(r => { setDate(r.data.period.to); setLatest(r.data.period.to); })
      .catch(() => setDate(localISO()));
  }, []);

  useEffect(() => {
    if (!date || (tab === 'bill' && !samiti)) return;
    let stale = false;
    setRows(null);
    const url = tab === 'daily' ? `/reports/daily?date=${date}`
      : `/reports/bill?samiti_id=${samiti}&from_date=${addDays(date, 1 - span)}&to_date=${date}`;
    api.get(url).then(r => { if (!stale) setRows(r.data); })
      .catch(() => { if (!stale) { setRows([]); toast('Could not load the report', true); } });
    return () => { stale = true; };
  }, [tab, date, samiti, span]);

  if (!date) return <Page title="Reports"><Loading /></Page>;

  const data: any[] = rows && rows.length && (tab === 'daily') === ('samiti_name' in rows[0]) ? rows : [];
  const milk = data.reduce((a, r) => a + Number(tab === 'daily' ? r.total_milk : r.milk), 0);
  const amount = data.reduce((a, r) => a + Number(tab === 'daily' ? r.total_amount : r.amount), 0);
  const chosen = samitis.find(x => x.id === samiti);

  const head = tab === 'daily' ? ['Samiti', 'Litres', 'Fat', 'SNF', 'Amount'] : ['Date', 'Litres', 'Fat', 'SNF', 'Rate', 'Amount'];
  const dec = (v: any) => v === null ? '–' : Number(v).toFixed(2);
  const body = data.map(r => tab === 'daily'
    ? [r.samiti_name, num(r.total_milk, 1), dec(r.avg_fat), dec(r.avg_snf), money(r.total_amount)]
    : [fmtDate(String(r.date), false), num(r.milk, 1), dec(r.fat), dec(r.snf), dec(r.rate), money(r.amount)]);

  return (
    <Page title="Reports" subtitle="Daily collection report and samiti-wise bill."
      action={data.length ? <Button small kind="ghost" icon="download" label="Download CSV"
        onPress={() => downloadCsv(`${tab === 'daily' ? 'daily' : `bill_${chosen?.name}`}_${date}.csv`, [head, ...body])} /> : undefined}>
      <Chips value={tab} onChange={setTab} options={[{ value: 'daily', label: 'Daily report' }, { value: 'bill', label: 'Samiti bill' }]} />
      <Card title={tab === 'daily' ? fmtDate(date) : `Up to ${fmtDate(date)}`} right={
        <Row>
          <Button small kind="ghost" icon="chevron-left" label="Earlier" onPress={() => setDate(addDays(date, -1))} />
          <Button small kind="ghost" icon="chevron-right" label="Later" disabled={date >= localISO()} onPress={() => setDate(addDays(date, 1))} />
          <Button small kind="ghost" label="Latest records" onPress={() => setDate(latest)} />
        </Row>
      }>
        {tab === 'bill' && (
          <>
            <Chips value={span} onChange={setSpan} options={[{ value: 10, label: '10 days' }, { value: 15, label: '15 days' }, { value: 30, label: '30 days' }]} />
            <Field value={query} onChangeText={setQuery} placeholder="Search samiti" />
            <Chips value={samiti} onChange={setSamiti}
              options={samitis.filter(x => x.name.toLowerCase().includes(query.toLowerCase())).map(x => ({ value: x.id as number, label: x.name }))} />
          </>
        )}
      </Card>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Total milk" value={`${num(milk, 1)} L`} icon="water" />
        <Stat label="Total amount" value={money(Math.round(amount * 100) / 100)} icon="currency-inr" />
        <Stat label={tab === 'daily' ? 'Samitis' : 'Entries'} value={String(data.length)} icon="home-group" />
      </Row>
      <Card title={tab === 'bill' ? chosen?.name : 'Samiti-wise'}>
        {!rows ? <Loading /> : !data.length ? <Empty text="No records for this selection." /> : <Table head={head} rows={body} />}
        {tab === 'bill' && data.length > 0 && <Text style={s.hint}>Each day can have a morning and an evening entry.</Text>}
      </Card>
    </Page>
  );
}
