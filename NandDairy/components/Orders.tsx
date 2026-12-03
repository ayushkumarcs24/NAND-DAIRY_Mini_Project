import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import api from '../services/api';
import { C } from '../constants/Theme';
import { Badge, Button, Card, Chips, Empty, Loading, Page, Row, Sheet, Table, s, useToast } from './ui';
import { confirmAction } from '../utils/confirm';
import { errMsg, fmtDate, money, num } from '../utils/format';

const TONE = { paid: 'success', pending: 'warning', overdue: 'danger' } as const;
const NAME = { paid: 'Paid', pending: 'Pending', overdue: 'Overdue' } as const;

// Used by both the admin (can mark paid) and the distributor (own orders only)
export default function Orders({ admin }: { admin?: boolean }) {
  const toast = useToast();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState<any>(null);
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
    <Page title={admin ? 'Distributor orders' : 'My orders'} subtitle="Payment is due one day after the order.">
      <Chips value={filter} onChange={setFilter} options={[
        { value: 'all', label: 'All' }, { value: 'pending', label: 'Pending' },
        { value: 'overdue', label: 'Overdue' }, { value: 'paid', label: 'Paid' },
      ]} />
      {!orders ? <Loading /> : !list.length ? <Card><Empty icon="receipt" text="No orders here." /></Card> : list.map(o => (
        <Pressable key={o.id} onPress={() => view(o)}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ gap: 4, flexShrink: 1 }}>
                <Row>
                  <Text style={s.cardTitle}>Order #{o.id}</Text>
                  <Badge tone={TONE[o.status as keyof typeof TONE]} label={NAME[o.status as keyof typeof NAME]} />
                </Row>
                {admin && <Text style={s.td}>{o.distributor_name} · {o.distributor_mobile}</Text>}
                <Text style={s.hint}>
                  Placed {fmtDate(o.created_at)} · {o.paid_at ? `Paid ${fmtDate(o.paid_at)}` : `Due ${fmtDate(o.due_date)}`}
                </Text>
              </View>
              <Row>
                <Text style={[s.statValue, { fontSize: 20 }]}>{money(o.total_amount)}</Text>
                {admin && o.status !== 'paid' && <Button small label="Mark paid" onPress={() => markPaid(o.id)} />}
              </Row>
            </Row>
          </Card>
        </Pressable>
      ))}

      <Sheet visible={!!open} title={`Order #${open?.id ?? ''}`} onClose={() => setOpen(null)}>
        {!items ? <Loading /> : (
          <Table head={['Product', 'Qty', 'Rate', 'Amount']} widths={[2.4, 0.6, 1, 1.1]}
            rows={items.map(i => [i.product_name, num(i.quantity), money(i.unit_price), money(i.subtotal)])} />
        )}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={s.cardTitle}>Total</Text>
          <Text style={[s.statValue, { color: C.primary }]}>{money(open?.total_amount)}</Text>
        </Row>
        {!!open?.notes && <Text style={s.hint}>Note: {open.notes}</Text>}
        {admin && open && open.status !== 'paid' && <Button label="Mark order as paid" onPress={() => markPaid(open.id)} />}
      </Sheet>
    </Page>
  );
}
