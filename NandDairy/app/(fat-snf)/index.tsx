import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Badge, Button, Card, Chips, Empty, Field, Loading, Page, Row, Stat, Table, s, useToast } from '../../components/ui';
import { addDays, errMsg, fmtDate, localISO, money, num } from '../../utils/format';

const presets = (list: string[]) => list.map(v => ({ value: v, label: v }));

export default function QualityTesting() {
  const toast = useToast();
  const [pending, setPending] = useState<any[] | null>(null);
  const [id, setId] = useState<number | null>(null);
  const [fat, setFat] = useState('');
  const [snf, setSnf] = useState('');
  const [rate, setRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState(localISO());
  const [history, setHistory] = useState<any[]>([]);

  const loadPending = useCallback(() => {
    api.get('/fat-snf/pending').then(r => setPending(r.data)).catch(() => { setPending([]); toast('Could not load the queue', true); });
  }, []);
  useEffect(loadPending, [loadPending]);
  const loadHistory = useCallback(() => {
    api.get(`/fat-snf/history?date=${date}`).then(r => setHistory(r.data)).catch(() => {});
  }, [date]);
  useEffect(loadHistory, [loadHistory]);

  const current = pending?.find(p => p.milk_entry_id === id) || pending?.[0];
  const label = (p: any) => `${p.samiti_name} · ${num(p.milk_quantity_liters, 1)} L`;

  const submit = async () => {
    if (!current) return;
    if (![fat, snf, rate].every(v => v.trim() && Number.isFinite(Number(v)))) { toast('Fill fat, SNF and rate', true); return; }
    setSaving(true);
    try {
      await api.post('/fat-snf', { milk_entry_id: current.milk_entry_id, fat_value: Number(fat), snf_value: Number(snf), rate_per_liter: Number(rate) });
      toast(`Saved ${current.samiti_name}`);
      setFat(''); setSnf(''); setRate(''); setId(null);
      loadPending(); loadHistory();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); } finally { setSaving(false); }
  };

  return (
    <Page title="Quality testing" subtitle="Enter the test result and rate for each milk entry."
      action={pending ? <Badge tone={pending.length ? 'warning' : 'success'} label={`${pending.length} waiting`} /> : undefined}>
      {!pending ? <Loading /> : !current ? (
        <Card><Empty icon="check-circle-outline" text="Nothing is waiting for testing." />
          <Button kind="ghost" icon="refresh" label="Check again" onPress={loadPending} /></Card>
      ) : (
        <Row style={{ alignItems: 'flex-start' }}>
          <Card style={{ flexGrow: 2, flexBasis: 340 }} title={current.samiti_name}
            right={<Badge tone="primary" label={`${num(current.milk_quantity_liters, 1)} L`} />}>
            <Text style={s.hint}>Code {current.samiti_code} · {current.shift === 'morning' ? 'Morning' : 'Evening'} · {fmtDate(current.entry_date)}</Text>
            <Field label="Fat % (0 to 10)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" />
            <Chips value={fat} onChange={setFat} options={presets(['3.5', '4.0', '4.5', '5.0', '6.0'])} />
            <Field label="SNF % (0 to 15)" value={snf} onChangeText={setSnf} keyboardType="decimal-pad" />
            <Chips value={snf} onChange={setSnf} options={presets(['8.0', '8.5', '9.0', '9.5'])} />
            <Field label="Rate per litre (₹)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
            <Chips value={rate} onChange={setRate} options={presets(['44', '46', '48', '50', '52'])} />
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 14 }}>
              <Text style={s.label}>Amount to pay</Text>
              <Text style={s.statValue}>{Number(rate) > 0 ? money(Number(current.milk_quantity_liters) * Number(rate)) : '–'}</Text>
            </View>
            <Button label="Save and next" icon="check" onPress={submit} busy={saving} />
          </Card>
          <Card style={{ flexGrow: 1, flexBasis: 240 }} title="Queue">
            <Chips value={current.milk_entry_id} onChange={v => { setId(v); setFat(''); setSnf(''); setRate(''); }}
              options={pending.slice(0, 30).map(p => ({ value: p.milk_entry_id as number, label: label(p) }))} />
          </Card>
        </Row>
      )}

      <Card title={`Tested: ${fmtDate(date)}`} right={
        <Row>
          <Button small kind="ghost" icon="chevron-left" label="Earlier" onPress={() => setDate(addDays(date, -1))} />
          <Button small kind="ghost" icon="chevron-right" label="Later" disabled={date >= localISO()} onPress={() => setDate(addDays(date, 1))} />
        </Row>
      }>
        {!history.length ? <Empty text="No milk from this date has been tested." /> : (
          <>
            <Row style={{ alignItems: 'stretch' }}>
              <Stat label="Entries" value={String(history.length)} />
              <Stat label="Amount" value={money(Math.round(history.reduce((a, h) => a + Number(h.total_amount), 0)))} />
            </Row>
            <Table head={['Samiti', 'Litres', 'Fat', 'SNF', 'Rate', 'Amount']} widths={[1.8, 1, 0.7, 0.7, 0.8, 1.2]}
              rows={history.map(h => [h.samiti_name, num(h.milk_quantity_liters, 1), Number(h.fat_value).toFixed(1),
                Number(h.snf_value).toFixed(1), Number(h.rate_per_liter).toFixed(1), money(h.total_amount)])} />
          </>
        )}
      </Card>
    </Page>
  );
}
