import React, { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import api from '../../services/api';
import { C, R } from '../../constants/Theme';
import { Badge, Button, Card, Empty, Field, Loading, Page, Row, Select, Table, s, useToast } from '../../components/ui';
import { Check, Left, Refresh, Right } from '../../components/icons';
import { addDays, errMsg, fmtDate, localISO, money, num } from '../../utils/format';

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
  const label = (p: any) => `${p.samiti_name}, ${num(p.milk_quantity_liters, 1)} L, ${p.shift}, ${fmtDate(p.entry_date, false)}`;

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

  const box = { flexGrow: 1, flexBasis: 160 };

  return (
    <Page title="Quality testing"
      action={pending ? <Badge tone={pending.length ? 'warning' : 'success'} label={`${pending.length} waiting`} /> : undefined}>
      {!pending ? <Loading /> : !current ? (
        <Card>
          <Empty text="Nothing is waiting for testing." />
          <Row style={{ justifyContent: 'center' }}><Button kind="secondary" icon={Refresh} label="Check again" onPress={loadPending} /></Row>
        </Card>
      ) : (
        <Card title="Test result" description={`Samiti code ${current.samiti_code}`}>
          <Select label="Milk entry" value={current.milk_entry_id} onChange={v => { setId(v); setFat(''); setSnf(''); setRate(''); }}
            options={pending.map(p => ({ value: p.milk_entry_id as number, label: label(p) }))} />
          <Row style={{ alignItems: 'flex-start', gap: 12 }}>
            <View style={box}><Field label="Fat % (0 to 10)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="4.5" /></View>
            <View style={box}><Field label="SNF % (0 to 15)" value={snf} onChangeText={setSnf} keyboardType="decimal-pad" placeholder="8.5" /></View>
            <View style={box}><Field label="Rate per litre (₹)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="48.00" onSubmitEditing={submit} /></View>
          </Row>
          <Row style={{ justifyContent: 'space-between', backgroundColor: C.head, borderRadius: R.control, borderWidth: 1, borderColor: C.border, padding: 12 }}>
            <Text style={s.td}>Amount payable for {num(current.milk_quantity_liters, 1)} L</Text>
            <Text style={s.statValue}>{Number(rate) > 0 ? money(Number(current.milk_quantity_liters) * Number(rate)) : '–'}</Text>
          </Row>
          <Row><Button label="Save and next" icon={Check} onPress={submit} busy={saving} /></Row>
        </Card>
      )}

      <Card title={`Tested milk of ${fmtDate(date)}`} flush
        description={history.length ? `${history.length} entries, ${money(Math.round(history.reduce((a, h) => a + Number(h.total_amount), 0)))}` : undefined}
        right={
          <Row>
            <Button small kind="secondary" icon={Left} a11y="Earlier day" onPress={() => setDate(addDays(date, -1))} />
            <Button small kind="secondary" icon={Right} a11y="Later day" disabled={date >= localISO()} onPress={() => setDate(addDays(date, 1))} />
          </Row>
        }>
        <Table rows={history} minWidth={620} empty="No milk from this date has been tested." columns={[
          { title: 'Samiti', flex: 1.8, render: h => <Text style={s.strong}>{h.samiti_name}</Text> },
          { title: 'Litres', right: true, render: h => num(h.milk_quantity_liters, 1) },
          { title: 'Fat', flex: 0.7, right: true, render: h => Number(h.fat_value).toFixed(1) },
          { title: 'SNF', flex: 0.7, right: true, render: h => Number(h.snf_value).toFixed(1) },
          { title: 'Rate', flex: 0.8, right: true, render: h => Number(h.rate_per_liter).toFixed(1) },
          { title: 'Amount', flex: 1.2, right: true, render: h => money(h.total_amount) },
        ]} />
      </Card>
    </Page>
  );
}
