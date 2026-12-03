import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import api from '../../services/api';
import { Button, Card, Loading, Page, Row, Stat, Table, useToast } from '../../components/ui';
import { fmtDate, money, num } from '../../utils/format';

export default function Overview() {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    Promise.all(['/reports/summary', '/samitis', '/vehicles', '/products', '/orders', '/users'].map(u => api.get(u)))
      .then(([summary, samitis, vehicles, products, orders, users]) => setD({
        ...summary.data, samitis: samitis.data.length, vehicles: vehicles.data.length,
        products: products.data.length, orders: orders.data, users: users.data.length,
      }))
      .catch(() => toast('Could not load the overview', true));
  }, []);

  if (!d) return <Page title="Overview"><Loading /></Page>;
  const unpaid = d.orders.filter((o: any) => o.status !== 'paid');

  return (
    <Page title="Overview" subtitle={`Collection from ${fmtDate(d.period.from)} to ${fmtDate(d.period.to)} (latest 7 days with records)`}>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Milk collected" value={`${num(d.summary.total_milk)} L`} icon="water" />
        <Stat label="Paid to samitis" value={money(Math.round(d.summary.total_payout))} icon="cash" />
        <Stat label="Average fat / SNF" value={`${d.summary.avg_fat ?? '–'} / ${d.summary.avg_snf ?? '–'}`} icon="flask" />
        <Stat label="Unpaid orders" value={money(unpaid.reduce((a: number, o: any) => a + Number(o.total_amount), 0))}
          hint={`${unpaid.length} order(s)`} icon="clock-alert-outline" />
      </Row>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Samitis" value={String(d.samitis)} icon="home-group" />
        <Stat label="Vehicles" value={String(d.vehicles)} icon="truck" />
        <Stat label="Products" value={String(d.products)} icon="package-variant" />
        <Stat label="User accounts" value={String(d.users)} icon="account-group" />
      </Row>
      <Card title="Top samitis this period">
        <Table head={['Samiti', 'Milk (L)', 'Amount']}
          rows={d.leaderboard.map((r: any) => [r.samiti_name, num(r.total_milk), money(Math.round(r.total_amount))])} />
      </Card>
      <Row>
        <Button label="See forecasts" icon="chart-timeline-variant" onPress={() => router.replace('/(admin)/forecast' as any)} />
        <Button label="Sales report" kind="ghost" icon="chart-bar" onPress={() => router.replace('/(admin)/sales' as any)} />
      </Row>
    </Page>
  );
}
