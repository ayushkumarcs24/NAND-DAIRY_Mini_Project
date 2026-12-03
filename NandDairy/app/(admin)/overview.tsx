import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import api from '../../services/api';
import { Badge, Button, Card, Loading, Page, Stats, Table, s, useToast } from '../../components/ui';
import * as I from '../../components/icons';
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
  const go = (page: string) => router.replace(`/(admin)/${page}` as any);

  return (
    <Page title="Overview" subtitle={`${fmtDate(d.period.from)} to ${fmtDate(d.period.to)}`}>
      <Stats items={[
        { label: 'Milk collected', value: `${num(d.summary.total_milk)} L` },
        { label: 'Payable to samitis', value: money(Math.round(d.summary.total_payout)) },
        { label: 'Average fat / SNF', value: `${d.summary.avg_fat ?? '–'} / ${d.summary.avg_snf ?? '–'}` },
        { label: 'Unpaid distributor orders', value: money(unpaid.reduce((a: number, o: any) => a + Number(o.total_amount), 0)), hint: `${unpaid.length} ${unpaid.length === 1 ? 'order' : 'orders'}` },
      ]} />
      <Stats items={[
        { label: 'Samitis', value: String(d.samitis) },
        { label: 'Vehicles', value: String(d.vehicles) },
        { label: 'Products', value: String(d.products) },
        { label: 'User accounts', value: String(d.users) },
      ]} />
      <Card title="Top samitis" flush>
        <Table rows={d.leaderboard as any[]} columns={[
          { title: 'Samiti', flex: 2, render: r => <Text style={s.strong}>{r.samiti_name}</Text> },
          { title: 'Milk (L)', right: true, render: r => num(r.total_milk) },
          { title: 'Amount', right: true, render: r => money(Math.round(r.total_amount)) },
        ]} />
      </Card>
      <Card title="Recent orders" flush right={<Button small kind="secondary" icon={I.Orders} label="All orders" onPress={() => go('distributor-orders')} />}>
        <Table rows={(d.orders as any[]).slice(0, 5)} minWidth={480} empty="No distributor orders yet." columns={[
          { title: 'Order', render: o => `#${o.id}` },
          { title: 'Distributor', flex: 2, render: o => o.distributor_name },
          { title: 'Status', render: o => <Badge tone={o.status === 'paid' ? 'success' : o.status === 'overdue' ? 'danger' : 'warning'} label={o.status[0].toUpperCase() + o.status.slice(1)} /> },
          { title: 'Amount', right: true, render: o => money(o.total_amount) },
        ]} />
      </Card>
    </Page>
  );
}
