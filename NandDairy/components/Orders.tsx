import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../services/api';
import { C } from '../constants/Theme';
import { Badge, Button, Card, Loading, Page, Row, Segmented, Sheet, Table, s, useToast } from './ui';
import { confirmAction } from '../utils/confirm';
import { errMsg, fmtDate, money, num } from '../utils/format';

const TONE: Record<string, 'success' | 'warning' | 'danger'> = { paid: 'success', pending: 'warning', overdue: 'danger' };
const NAME: Record<string, string> = { paid: 'Paid', pending: 'Pending', overdue: 'Overdue' };

// Used by both the admin (can mark paid) and the distributor (own orders only)
export default function Orders({ admin }: { admin?: boolean }) {
  const toast = useToast();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState<any>(null);
  const [shown, setShown] = useState(50);      // long lists are drawn a part at a time
  const [items, setItems] = useState<any[] | null>(null);

  const load = useCallback(() => {
    api.get('/orders').then(r => setOrders(r.data)).catch(() => { setOrders([]); toast('Could not load orders', true); });
  }, []);
  useEffect(load, [load]);

  const view = (o: any) => {
    setOpen(o); setItems(null);
    api.get(`/orders/${o.id}/items`).then(r => setItems(r.data)).catch(() => setItems([]));
  };

  const markPaid = (id: number) => confirmAction('Mark as paid', `Record order #${id} as paid?`, 'Mark paid', async () => {
    try {
      await api.patch(`/orders/${id}/pay`);
      toast(`Order #${id} marked as paid`); setOpen(null); load();
    } catch (e) { toast(errMsg(e, 'Could not update the order'), true); }
  });

  const list = (orders || []).filter(o => filter === 'all' || o.status === filter);

  return (
    <Page title={admin ? 'Orders' : 'My orders'} subtitle={admin ? undefined : 'Payment is due one day after the order.'}>
      <Segmented value={filter} onChange={v => { setFilter(v); setShown(50); }} options={[
        { value: 'all', label: 'All' }, { value: 'pending', label: 'Pending' },
        { value: 'overdue', label: 'Overdue' }, { value: 'paid', label: 'Paid' },
      ]} />
      {!orders ? <Loading /> : (
        <Card flush>
          <Table rows={list.slice(0, shown)} onRow={view} minWidth={admin ? 760 : 520} empty="No orders here." columns={[
            { title: 'Order', flex: 0.7, render: o => <Text style={s.strong}>#{o.id}</Text> },
            ...(admin ? [{ title: 'Distributor', flex: 1.6, render: (o: any) => o.distributor_name }] : []),
            { title: 'Placed', render: o => fmtDate(o.created_at) },
            { title: 'Due', render: o => fmtDate(o.due_date) },
            { title: 'Status', render: o => <Badge tone={TONE[o.status]} label={NAME[o.status]} /> },
            { title: 'Amount', right: true, render: o => money(o.total_amount) },
            ...(admin ? [{ title: 'Action', right: true, render: (o: any) => o.status === 'paid'
              ? <Text style={s.hint}>Paid {fmtDate(o.paid_at, false)}</Text>
              : <Button small kind="secondary" label="Mark paid" onPress={() => markPaid(o.id)} /> }] : []),
          ]} />
          {list.length > shown && (
            <Button kind="secondary" label={`Show more (${num(Math.min(shown, list.length))} of ${num(list.length)})`}
              onPress={() => setShown(n => n + 100)} />
          )}
        </Card>
      )}

      <Sheet visible={!!open} title={`Order #${open?.id ?? ''}`} onClose={() => setOpen(null)}>
        {!items ? <Loading /> : (
          <Card flush>
            <Table rows={items} columns={[
              { title: 'Product', flex: 2.2, render: i => i.product_name },
              { title: 'Qty', flex: 0.6, right: true, render: i => num(i.quantity) },
              { title: 'Rate', right: true, render: i => money(i.unit_price) },
              { title: 'Amount', flex: 1.1, right: true, render: i => money(i.subtotal) },
            ]} />
          </Card>
        )}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={s.cardTitle}>Total</Text>
          <Text style={[s.statValue, { color: C.text }]}>{money(open?.total_amount)}</Text>
        </Row>
        {!!open?.notes && <Text style={s.hint}>Note: {open.notes}</Text>}
        {admin && open && open.status !== 'paid' && <Button label="Mark order as paid" onPress={() => markPaid(open.id)} />}
      </Sheet>
    </Page>
  );
}
