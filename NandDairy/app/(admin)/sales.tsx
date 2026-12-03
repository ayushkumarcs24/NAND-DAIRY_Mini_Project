import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { Button, Card, Chips, Empty, Loading, Page, Row, Stat, Table, useToast } from '../../components/ui';
import Chart, { Bars } from '../../components/Chart';
import { C } from '../../constants/Theme';
import { downloadCsv, money, num } from '../../utils/format';

export default function SalesReport() {
  const toast = useToast();
  const [days, setDays] = useState(30);
  const [by, setBy] = useState<'revenue' | 'quantity'>('revenue');
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    setD(null);
    api.get(`/sales?days=${days}`).then(r => setD(r.data)).catch(() => toast('Could not load the sales report', true));
  }, [days]);

  const top = d ? [...d.byProduct].sort((a: any, b: any) => b[by] - a[by]).slice(0, 10) : [];

  return (
    <Page title="Sales report" subtitle="Built from the orders distributors have placed on this website."
      action={d && d.byProduct.length > 0 && (
        <Button small kind="ghost" icon="download" label="Download CSV"
          onPress={() => downloadCsv('sales_report.csv',
            [['Product', 'Quantity', 'Amount (Rs)'], ...d.byProduct.map((p: any) => [p.name, p.quantity, p.revenue])])} />
      )}>
      <Chips value={days} onChange={setDays} options={[
        { value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }, { value: 0, label: 'All time' },
      ]} />
      {!d ? <Loading /> : (
        <>
          <Row style={{ alignItems: 'stretch' }}>
            <Stat label="Sales value" value={money(d.totals.revenue)} icon="currency-inr" />
            <Stat label="Orders" value={num(d.totals.orders)} icon="receipt" />
            <Stat label="Received" value={money(d.totals.paid)} icon="check-circle-outline" tone={C.success} />
            <Stat label="Still to receive" value={money(d.totals.unpaid)} icon="clock-outline" tone={C.warning} />
          </Row>
          {d.totals.orders === 0 ? (
            <Card><Empty icon="chart-bar" text="No orders in this period yet. Place an order from a distributor account and it will appear here." /></Card>
          ) : (
            <>
              <Card title="Sales by day">
                <Chart unit="₹" dates={d.byDay.map((x: any) => x.date)}
                  series={[{ name: 'Sales', color: C.primary, values: d.byDay.map((x: any) => x.revenue) }]} />
              </Card>
              <Card title="Top products"
                right={<Chips value={by} onChange={setBy} options={[{ value: 'revenue', label: 'By value' }, { value: 'quantity', label: 'By packs' }]} />}>
                <Bars rows={top.map((p: any) => ({ name: p.name, value: p[by] }))}
                  format={v => by === 'revenue' ? money(v) : `${num(v)} packs`} />
              </Card>
              <Card title="By category">
                <Bars rows={d.byCategory.map((c: any) => ({ name: c.name, value: c.revenue }))} format={money} />
              </Card>
              <Card title="By distributor">
                <Table head={['Distributor', 'Orders', 'Value', 'Unpaid']}
                  rows={d.byDistributor.map((x: any) => [x.name, x.orders, money(x.revenue), money(x.unpaid)])} />
              </Card>
            </>
          )}
        </>
      )}
    </Page>
  );
}
