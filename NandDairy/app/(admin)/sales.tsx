import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { Button, Card, Empty, Loading, Page, Segmented, Stats, Table, s, useToast } from '../../components/ui';
import { Download } from '../../components/icons';
import Chart, { Bars } from '../../components/Chart';
import { C } from '../../constants/Theme';
import { downloadCsv, money, num } from '../../utils/format';

export default function SalesReport() {
  const toast = useToast();
  const [days, setDays] = useState(30);
  const [by, setBy] = useState<'revenue' | 'quantity'>('revenue');
  const [d, setD] = useState<any>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    setD(null); setFailed(false);
    api.get(`/sales?days=${days}`).then(r => { if (!stale) setD(r.data); })
      .catch(() => { if (!stale) { setFailed(true); toast('Could not load the sales report', true); } });
    return () => { stale = true; };
  }, [days]);

  const top = d ? [...d.byProduct].sort((a: any, b: any) => b[by] - a[by]).slice(0, 10) : [];

  return (
    <Page title="Sales"
      action={<Button kind="secondary" icon={Download} label="Export CSV" disabled={!d?.byProduct.length}
        onPress={() => downloadCsv('sales_report.csv',
          [['Product', 'Packs', 'Amount (Rs)'], ...d.byProduct.map((p: any) => [p.name, p.quantity, p.revenue])])} />}>
      <Segmented value={days} onChange={setDays} options={[
        { value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }, { value: 0, label: 'All time' },
      ]} />
      {failed ? <Card><Empty text="The sales report is not available. The server may need to be updated." /></Card> : !d ? <Loading /> : (
        <>
          <Stats items={[
            { label: 'Sales value', value: money(d.totals.revenue) },
            { label: 'Orders', value: num(d.totals.orders) },
            { label: 'Received', value: money(d.totals.paid) },
            { label: 'Outstanding', value: money(d.totals.unpaid) },
          ]} />
          {d.totals.orders === 0 ? (
            <Card><Empty text="No orders in this period. Orders placed by distributors appear here." /></Card>
          ) : (
            <>
              <Card title="Sales by day">
                <Chart unit="₹" dates={d.byDay.map((x: any) => x.date)}
                  series={[{ name: 'Sales', color: C.primary, values: d.byDay.map((x: any) => x.revenue) }]} />
              </Card>
              <Card title="Top products"
                right={<Segmented value={by} onChange={setBy} options={[{ value: 'revenue', label: 'Value' }, { value: 'quantity', label: 'Packs' }]} />}>
                <Bars rows={top.map((p: any) => ({ name: p.name, value: p[by] }))}
                  format={v => by === 'revenue' ? money(v) : `${num(v)} packs`} />
              </Card>
              <Card title="By category">
                <Bars rows={d.byCategory.map((c: any) => ({ name: c.name, value: c.revenue }))} format={money} />
              </Card>
              <Card title="By distributor" flush>
                <Table rows={d.byDistributor as any[]} minWidth={440} columns={[
                  { title: 'Distributor', flex: 2, render: x => <Text style={s.strong}>{x.name}</Text> },
                  { title: 'Orders', right: true, render: x => x.orders },
                  { title: 'Value', right: true, render: x => money(x.revenue) },
                  { title: 'Outstanding', right: true, render: x => money(x.unpaid) },
                ]} />
              </Card>
            </>
          )}
        </>
      )}
    </Page>
  );
}
