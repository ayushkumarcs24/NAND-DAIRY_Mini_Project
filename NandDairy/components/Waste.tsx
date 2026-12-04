import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import api from '../services/api';
import { Button, Card, Empty, Field, Loading, Page, Segmented, Select, Sheet, Table, s, useToast, useWide } from './ui';
import { Bars } from './Chart';
import { Download, Plus, Trash } from './icons';
import { C } from '../constants/Theme';
import { addDays, downloadCsv, errMsg, fmtDate, money, num } from '../utils/format';

const DEEP = '#6E2A1E';

/* Milk and product waste: record it, see what to do with it, and see what it costs.
   The admin sees every record; other logins see and add their own. */
export default function Waste({ admin = false }: { admin?: boolean }) {
  const toast = useToast();
  const wide = useWide();
  const [days, setDays] = useState(30);
  const [d, setD] = useState<any>(null);
  const [options, setOptions] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<any>(null);
  const [round, setRound] = useState(0);
  const reload = useCallback(() => setRound(r => r + 1), []);

  useEffect(() => {
    let stale = false;
    setFailed(false);
    Promise.all([api.get(`/waste?days=${days}`), api.get('/waste/options')])
      .then(([a, b]) => { if (!stale) { setD(a.data); setOptions(b.data); } })
      .catch(() => { if (!stale) { setFailed(true); toast('Could not load waste records', true); } });
    return () => { stale = true; };
  }, [days, round]);

  const remove = async () => {
    try {
      await api.delete(`/waste/${removing.id}`);
      toast('Record removed');
      setRemoving(null); reload();
    } catch (e) { toast(errMsg(e, 'Could not remove the record'), true); }
  };

  if (failed) return <Page title="Waste"><Card><Empty text="Waste records are not available. The server may need to be updated." /></Card></Page>;
  if (!d || !options) return <Page title="Waste"><Loading /></Page>;
  const t = d.totals;

  const chart = (title: string, rows: any[]) => (
    <View style={{ flexGrow: 1, flexBasis: 300, minWidth: 0 }}>
      <Card title={title}><Bars rows={rows.slice(0, 6).map((r: any) => ({ name: r.name, value: Math.round(r.lost) }))} format={money} /></Card>
    </View>
  );

  return (
    <Page title="Waste"
      action={<Button icon={Plus} label="Record waste" onPress={() => setAdding(true)} />}>
      <View style={[st.band, !wide && { padding: 20 }]}>
        <Text style={[st.heading, !wide && { fontSize: 46, lineHeight: 66 }]}>Save milk</Text>
        <Text style={st.sub}>What was wasted and what was done with it</Text>
        <View style={st.figures}>
          {[
            ['Lost', money(Math.round(t.lost))], ['Got back', money(Math.round(t.recovered))],
            ...(options.milk ? [['Raw milk affected', `${num(t.milkLitres, 0)} L`]] : []), ['Records', num(t.count)],
          ].map(([label, value], i) => (
            <View key={label} style={{ minWidth: 130 }}>
              <Text style={st.figLabel}>{label}</Text>
              <Text style={[st.figure, i === 0 && { fontSize: wide ? 52 : 38 }]}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      <Segmented value={days} onChange={setDays} options={[
        { value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' },
      ]} />

      {!t.count ? <Card><Empty text="No waste recorded in this period. Use Record waste when milk or a product cannot be sold as planned." /></Card> : (
        <>
          <View style={st.grid}>
            {chart('Why it happened', d.byReason)}
            {chart('Where it happened', d.byStage)}
            {admin && chart('Which items', d.byItem)}
            {chart('What was done', d.byAction)}
            {admin && d.bySamiti.length > 0 && chart('Raw milk by samiti', d.bySamiti)}
          </View>
          {d.treatment.length > 0 && (
            <Card title="Waste treatment" description="How each lot was dealt with, and how to do it safely">
              {d.treatment.map((a: any) => (
                <View key={a.key} style={st.tip}>
                  <Text style={[s.strong, { fontSize: 14 }]}>
                    {a.name}: {[a.litres && `${num(a.litres)} L milk`, a.packs && `${num(a.packs)} packs`].filter(Boolean).join(', ')}
                  </Text>
                  <Text style={st.tipText}>{a.steps}</Text>
                </View>
              ))}
            </Card>
          )}
          {d.prevent.length > 0 && (
            <Card title="How to reduce it" description="Based on the reasons that cost the most in this period">
              {d.prevent.map((p: any) => (
                <View key={p.reason} style={st.tip}>
                  <Text style={[s.strong, { fontSize: 14 }]}>{p.reason}</Text>
                  <Text style={st.tipText}>{p.tip}</Text>
                </View>
              ))}
            </Card>
          )}
          <Card title="Records" flush
            right={admin && <Button kind="secondary" icon={Download} label="Export CSV" onPress={() => downloadCsv('waste_records.csv', [
              ['Date', 'Item', 'Quantity', 'Unit', 'Where', 'Why', 'Done', 'Value (Rs)', 'Got back (Rs)', 'Samiti', 'Recorded by', 'Note'],
              ...d.records.map((r: any) => [r.date, r.item_name, r.quantity, r.unit, r.stage, r.reason, r.action, r.value, r.recovered, r.samiti || '', r.entered_by || '', r.notes || '']),
            ])} />}>
            <Table rows={d.records.slice(0, 50) as any[]} minWidth={admin ? 820 : 640} columns={[
              { title: 'Item', flex: 2, render: r => (
                <View><Text style={s.strong}>{r.item_name}</Text>
                  <Text style={s.hint}>{fmtDate(r.date)}{r.samiti ? `, ${r.samiti}` : ''}</Text></View>) },
              { title: 'Quantity', render: r => `${num(r.quantity, r.quantity % 1 ? 1 : 0)} ${r.unit}` },
              { title: 'Why', flex: 1.6, render: r => r.reason },
              { title: 'Done', flex: 1.6, render: r => r.action },
              { title: 'Lost', right: true, render: r => money(Math.round(r.value - r.recovered)) },
              ...(admin ? [{ title: '', flex: 0.4, right: true, render: (r: any) => (
                <Button small kind="ghost" icon={Trash} a11y={`Remove record ${r.id}`} onPress={() => setRemoving(r)} />) }] : []),
            ]} />
          </Card>
        </>
      )}

      {adding && <AddWaste options={options} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      <Sheet visible={!!removing} title="Remove this record?" onClose={() => setRemoving(null)}>
        <Text style={s.td}>{removing?.item_name}, {removing && fmtDate(removing.date)}. This cannot be undone.</Text>
        <Button label="Remove record" onPress={remove} />
      </Sheet>
    </Page>
  );
}

function AddWaste({ options, onClose, onSaved }: { options: any; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [item, setItem] = useState<number>(options.milk ? 0 : -1);   // 0 is raw milk, -1 not chosen
  const [quantity, setQuantity] = useState('');
  const [date, setDate] = useState<string>(options.today);
  const [stage, setStage] = useState<string | null>(options.stages.length === 1 ? options.stages[0].key : null);
  const [reason, setReason] = useState<string | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [samiti, setSamiti] = useState<number | null>(null);
  const [recovered, setRecovered] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const milk = item === 0;
  const product = options.products.find((p: any) => p.id === item);
  const kind = milk ? 'milk' : 'product';
  const reasons = Object.entries<any>(options.reasons).filter(([, r]) => r[kind]);
  const rule = reason ? options.reasons[reason] : null;
  const allowed: string[] = rule?.[kind] ?? [];
  const chosen = action && allowed.includes(action) ? action : null;
  const price = milk ? options.milkRate : product?.price ?? 0;
  const value = Number(quantity) > 0 ? Number(quantity) * price : 0;
  const recovers = !!chosen && options.actions[chosen].recovers;

  const save = async () => {
    if (item < 0) return toast('Choose the item', true);
    if (!(Number(quantity) > 0)) return toast('Enter the quantity', true);
    if (!stage || !reason || !chosen) return toast('Choose where, why and what was done', true);
    setBusy(true);
    try {
      await api.post('/waste', {
        product_id: item || null, quantity: Number(quantity), date, stage, reason, action: chosen,
        samiti_id: milk ? samiti : null, recovered: recovers ? Number(recovered || 0) : 0, notes,
      });
      toast('Waste recorded');
      onSaved();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); setBusy(false); }
  };

  return (
    <Sheet visible title="Record waste" onClose={onClose}>
      <Select label="Item" value={item < 0 ? null : item} onChange={(v: number) => { setItem(v); setReason(null); setAction(null); }}
        options={[
          ...(options.milk ? [{ value: 0, label: 'Raw milk' }] : []),
          ...options.products.map((p: any) => ({ value: p.id as number, label: p.name })),
        ]} />
      <Field label={milk ? 'Quantity in litres' : 'Number of packs'} value={quantity} keyboardType="decimal-pad"
        onChangeText={v => setQuantity(v.replace(/[^0-9.]/g, ''))} />
      <Select label="Date" value={date} onChange={setDate} options={[0, 1, 2, 3, 4, 5, 6].map(i => {
        const day = addDays(options.today, -i);
        return { value: day, label: i === 0 ? `Today, ${fmtDate(day, false)}` : fmtDate(day, false) };
      })} />
      {options.stages.length > 1 && (
        <Select label="Where it happened" value={stage} onChange={setStage}
          options={options.stages.map((x: any) => ({ value: x.key as string, label: x.label }))} />
      )}
      {milk && (
        <Select label="Samiti (if known)" value={samiti} onChange={setSamiti}
          options={options.samitis.map((x: any) => ({ value: x.id as number, label: x.name }))} />
      )}
      <Select label="Why it happened" value={reason} onChange={(v: string) => { setReason(v); setAction(null); }}
        options={reasons.map(([key, r]) => ({ value: key, label: r.label }))} />
      {!!rule && (
        <View style={st.advice} accessibilityLiveRegion="polite">
          <Text style={st.adviceHead}>What to do</Text>
          <Text style={st.adviceText}>{rule.advice}</Text>
        </View>
      )}
      {!!rule && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>What was done with it</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {allowed.map(key => {
              const on = chosen === key;
              return (
                <Pressable key={key} onPress={() => setAction(key)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={[st.choice, on && { backgroundColor: C.text, borderColor: C.text }]}>
                  <Text style={{ fontSize: 13, color: on ? '#fff' : C.body }}>{options.actions[key].label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {recovers && <Field label="Money got back (₹)" value={recovered} keyboardType="decimal-pad"
        onChangeText={v => setRecovered(v.replace(/[^0-9.]/g, ''))} />}
      <Field label="Note (optional)" value={notes} onChangeText={setNotes} maxLength={300} />
      {value > 0 && <Text style={s.td}>Value of this stock: <Text style={s.strong}>{money(Math.round(value))}</Text></Text>}
      <Button label="Save record" onPress={save} busy={busy} />
    </Sheet>
  );
}

const st = StyleSheet.create({
  band: { backgroundColor: DEEP, borderRadius: 24, padding: 32, gap: 6 },
  heading: { color: '#fff', fontSize: 76, lineHeight: 106, fontWeight: '700' },
  sub: { color: '#F6DDD6', fontSize: 16 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 44, rowGap: 16, marginTop: 22 },
  figLabel: { color: '#E9C2B8', fontSize: 13 },
  figure: { color: '#fff', fontSize: 28, fontWeight: '600', letterSpacing: -0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 36, rowGap: 20 },
  tip: { gap: 2 },
  tipText: { fontSize: 14, lineHeight: 20, color: C.body },
  advice: { backgroundColor: '#FBEFEA', borderRadius: 14, padding: 14, gap: 4 },
  adviceHead: { fontSize: 13, fontWeight: '600', color: DEEP },
  adviceText: { fontSize: 14, lineHeight: 20, color: DEEP },
  choice: { borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
});
