import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Empty, Field, Loading, Page, Select, Sheet, Table, s, useToast, useWide } from '../../components/ui';
import { Pencil, Plus, Trash } from '../../components/icons';
import { errMsg, fmtDate, money, num } from '../../utils/format';

const DEEP = '#102A56';
const digits = (v: string) => v.replace(/[^0-9.]/g, '');

/* What to make, what is about to expire, and what to send for treatment */
export default function Planning() {
  const toast = useToast();
  const wide = useWide();
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const [adding, setAdding] = useState<{ product: number | null; quantity: string } | null>(null);
  const [editing, setEditing] = useState<any>(null);
  const [clearing, setClearing] = useState<any>(null);
  const reload = useCallback(() => { setAdding(null); setEditing(null); setClearing(null); setRound(r => r + 1); }, []);

  useEffect(() => {
    api.get('/planning').then(r => setD(r.data))
      .catch(e => setError(errMsg(e, 'Could not load the plan. The server may need to be updated.')));
  }, [round]);

  if (error) return <Page title="Stock plan"><Card><Empty text={error} /></Card></Page>;
  if (!d) return <Page title="Stock plan"><Loading /></Page>;

  const week = d.week;
  const supply = week.reduce((a: number, x: any) => a + x.supply, 0);
  const need = week.reduce((a: number, x: any) => a + x.need, 0);
  const risk = d.products.reduce((a: number, p: any) => a + p.riskValue, 0);
  const expired = d.expired.reduce((a: number, p: any) => a + p.value, 0);
  const atRisk = d.products.filter((p: any) => p.atRisk > 0);

  const remove = async (id: number) => {
    try { await api.delete(`/planning/batches/${id}`); toast('Batch removed'); reload(); }
    catch (e) { toast(errMsg(e, 'Could not remove the batch'), true); }
  };

  const advice = (p: any) => p.atRisk > 0
    ? `Stop making. ${num(p.atRisk)} may not sell by ${fmtDate(p.riskDate, false)}`
    : p.make > 0 ? `Make ${num(p.make)}` : 'Enough in stock';

  return (
    <Page title="Stock plan" action={<Button icon={Plus} label="Add stock made" onPress={() => setAdding({ product: null, quantity: '' })} />}>
      <View style={[st.band, !wide && { padding: 20 }]}>
        <Text style={[st.heading, !wide && { fontSize: 44, lineHeight: 62 }]}>Make what sells</Text>
        <Text style={st.sub}>Next 7 days, from the forecast of milk coming in and orders going out</Text>
        <View style={st.figures}>
          {[
            ['Milk coming', `${num(supply)} L`], ['Needed for orders', `${num(need)} L`],
            [supply >= need ? 'Extra milk' : 'Short of milk', `${num(Math.abs(supply - need))} L`],
            ['Stock that may expire', money(risk)], ['Already expired', money(expired)],
          ].map(([label, value]) => (
            <View key={label} style={{ minWidth: 130 }}>
              <Text style={st.figLabel}>{label}</Text>
              <Text style={st.figure}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      <Card title="Today" description={`Raw milk does not keep. Use it within ${d.milk.days} days, kept at 4°C or colder.`}>
        <Text style={st.line}>
          About <Text style={st.bold}>{num(d.milk.coming)} L</Text> of milk is expected.
          Making the suggested products needs <Text style={st.bold}>{num(d.milk.forProducts)} L</Text>.
        </Text>
        <Text style={st.line}>
          {d.milk.spare > 0
            ? <>That leaves <Text style={st.bold}>{num(d.milk.spare)} L</Text> to use today. Sell it as bulk milk, or turn it into ghee or milk powder, which keep much longer.</>
            : <>There is <Text style={st.bold}>{num(-d.milk.spare)} L</Text> less than needed. Make the fastest selling products first.</>}
        </Text>
        {d.milk.waiting !== null && (
          <Text style={st.line}>Raw milk from the last {d.milk.days} days not yet shown as used: {num(d.milk.waiting)} L.</Text>
        )}
      </Card>

      {atRisk.length > 0 && (
        <Card title="Sell these first" description="These may reach the last selling date unsold. Do not make more: offer them to distributors, or sell early at a lower price.">
          {atRisk.slice(0, 5).map((p: any) => (
            <Text key={p.id} style={st.line}>
              <Text style={st.bold}>{p.name}</Text>: {num(p.atRisk)} {p.atRisk === 1 ? 'pack' : 'packs'} by {fmtDate(p.riskDate, false)} ({money(p.riskValue)})
            </Text>
          ))}
          {atRisk.length > 5 && <Text style={s.hint}>{atRisk.length - 5} more are marked in the production plan below.</Text>}
        </Card>
      )}

      <Card title="Production plan" flush
        description="Make enough for up to 3 days of orders, never more than the shelf life. Tap the pencil to set your own shelf life.">
        <Table rows={d.products as any[]} minWidth={820} empty="No orders or stock yet." columns={[
          { title: 'Product', flex: 2, render: p => (
            <View><Text style={s.strong}>{p.name}</Text><Text style={s.hint}>Keeps {p.shelf} days, {num(p.milk, p.milk % 1 ? 2 : 0)} L milk each</Text></View>) },
          { title: 'In stock', right: true, render: p => num(p.inStock) },
          { title: 'Orders a day', right: true, render: p => p.perDay },
          { title: 'Stock lasts', right: true, render: p => p.daysLeft === null ? 'No orders' : `${p.daysLeft} days` },
          { title: 'What to do', flex: 2.2, render: p => (
            <Text style={[s.td, p.atRisk > 0 && { color: C.danger }, p.make > 0 && s.strong]}>{advice(p)}</Text>) },
          { title: '', flex: 0.4, right: true, render: p => (
            <Button small kind="ghost" icon={Pencil} a11y={`Edit ${p.name}`}
              onPress={() => setEditing({ id: p.id, name: p.name, shelf: String(p.shelf), milk: String(p.milk) })} />) },
        ]} />
      </Card>

      {d.expired.length > 0 && (
        <Card title="Expired, waiting for treatment" description="Past the last selling date. These must not be sold or made into food." flush>
          <Table rows={d.expired.slice(0, 20) as any[]} minWidth={620} columns={[
            { title: 'Product', flex: 2, render: e => <Text style={s.strong}>{e.name}</Text> },
            { title: 'Packs', right: true, render: e => num(e.quantity) },
            { title: 'Last day', right: true, render: e => fmtDate(e.expiry, false) },
            { title: 'Value', right: true, render: e => money(e.value) },
            { title: '', right: true, render: e => <Button small kind="secondary" label="Treat" onPress={() => setClearing(e)} /> },
          ]} />
        </Card>
      )}

      <Card title="Stock in hand" description="Oldest batches are sold first" flush>
        <Table rows={d.batches.filter((b: any) => b.left > 0) as any[]} minWidth={620}
          empty="No stock recorded. Use Add stock made after each production run." columns={[
          { title: 'Product', flex: 2, render: b => <Text style={s.strong}>{b.name}</Text> },
          { title: 'Made', right: true, render: b => fmtDate(b.made, false) },
          { title: 'Sell by', right: true, render: b => fmtDate(b.expiry, false) },
          { title: 'Left', right: true, render: b => `${num(b.left)} of ${num(b.quantity)}` },
          { title: '', flex: 0.4, right: true, render: b => (
            <Button small kind="ghost" icon={Trash} a11y={`Remove batch ${b.id}`} onPress={() => remove(b.id)} />) },
        ]} />
      </Card>

      {adding && <AddBatch products={d.allProducts} onClose={() => setAdding(null)} onSaved={reload} />}
      {editing && <EditProduct start={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {clearing && <Treat lot={clearing} today={d.today} onClose={() => setClearing(null)} onSaved={reload} />}
    </Page>
  );
}

function AddBatch({ products, onClose, onSaved }: { products: any[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [product, setProduct] = useState<number | null>(null);
  const [quantity, setQuantity] = useState('');
  const [ago, setAgo] = useState(0);
  const [busy, setBusy] = useState(false);
  const chosen = products.find(p => p.id === product);

  const save = async () => {
    if (!product) return toast('Choose the product', true);
    if (!(Number(quantity) > 0)) return toast('Enter the number of packs', true);
    setBusy(true);
    try {
      const r = await api.post('/planning/batches', { product_id: product, quantity: Number(quantity), days_ago: ago });
      toast(`Saved. Sell by ${fmtDate(r.data.expiry, false)}`);
      onSaved();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); setBusy(false); }
  };

  return (
    <Sheet visible title="Add stock made" onClose={onClose}>
      <Select label="Product" value={product} onChange={setProduct} options={products.map(p => ({ value: p.id as number, label: p.name }))} />
      <Field label="Number of packs" value={quantity} onChangeText={v => setQuantity(digits(v))} keyboardType="decimal-pad" />
      <Select label="Made" value={ago} onChange={setAgo} options={[0, 1, 2, 3, 4, 5, 6].map(i => (
        { value: i, label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : `${i} days ago` }))} />
      {!!chosen && <Text style={s.td}>Keeps {chosen.shelf} days. Uses about {num(chosen.milk * Number(quantity || 0))} L of milk.</Text>}
      <Button label="Save" onPress={save} busy={busy} />
    </Sheet>
  );
}

function EditProduct({ start, onClose, onSaved }: { start: any; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [shelf, setShelf] = useState<string>(start.shelf);
  const [milk, setMilk] = useState<string>(start.milk);
  const save = async () => {
    try {
      await api.put(`/planning/products/${start.id}`, { shelf: Number(shelf), milk: Number(milk) });
      toast('Saved'); onSaved();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); }
  };
  return (
    <Sheet visible title={start.name} onClose={onClose}>
      <Field label="Shelf life in days (as printed on the pack)" value={shelf} onChangeText={v => setShelf(digits(v))} keyboardType="number-pad" />
      <Field label="Litres of milk used for one pack" value={milk} onChangeText={v => setMilk(digits(v))} keyboardType="decimal-pad" />
      <Text style={s.hint}>A new shelf life applies to stock added from now on.</Text>
      <Button label="Save" onPress={save} />
    </Sheet>
  );
}

function Treat({ lot, today, onClose, onSaved }: { lot: any; today: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [action, setAction] = useState('biogas');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.post('/waste', {
        product_id: lot.product_id, batch_id: lot.batch, quantity: lot.quantity, date: today,
        stage: 'storage', reason: 'expired', action,
      });
      toast('Recorded in Waste'); onSaved();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); setBusy(false); }
  };
  return (
    <Sheet visible title="Send for treatment" onClose={onClose}>
      <Text style={s.td}>{lot.name}, {num(lot.quantity)} packs, last day {fmtDate(lot.expiry, false)}.</Text>
      <Select label="Treatment" value={action} onChange={setAction} options={[
        { value: 'biogas', label: 'Biogas or compost' },
        { value: 'discarded', label: 'Treated drain (effluent plant)' },
        { value: 'returned', label: 'Send back to the plant' },
      ]} />
      <Text style={s.hint}>Empty the packs and send the washed plastic to a recycler. Never pour milk products into an open drain.</Text>
      <Button label="Record" onPress={save} busy={busy} />
    </Sheet>
  );
}

const st = StyleSheet.create({
  band: { backgroundColor: DEEP, borderRadius: 24, padding: 32, gap: 6 },
  heading: { color: '#fff', fontSize: 68, lineHeight: 94, fontWeight: '700' },
  sub: { color: '#D5E0F5', fontSize: 16 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 40, rowGap: 16, marginTop: 22 },
  figLabel: { color: '#B6C7EA', fontSize: 13 },
  figure: { color: '#fff', fontSize: 28, fontWeight: '600', letterSpacing: -0.6 },
  line: { fontSize: 14, lineHeight: 22, color: C.body },
  bold: { fontWeight: '700', color: C.text },
});
