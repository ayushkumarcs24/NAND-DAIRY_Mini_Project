import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Chips, Empty, Field, Icon, Loading, Page, Row, Stat, Table, s, useToast } from '../../components/ui';
import { errMsg, fmtDate, localISO, num } from '../../utils/format';

export default function MilkEntry() {
  const toast = useToast();
  const today = localISO();
  const [shift, setShift] = useState<'morning' | 'evening'>(new Date().getHours() < 14 ? 'morning' : 'evening');
  const [vehicles, setVehicles] = useState<any[] | null>(null);
  const [query, setQuery] = useState('');
  const [vehicle, setVehicle] = useState<any>(null);
  const [samiti, setSamiti] = useState<number | null>(null);
  const [qty, setQty] = useState('');
  const [saving, setSaving] = useState(false);
  const [entries, setEntries] = useState<any[]>([]);

  useEffect(() => {
    api.get('/vehicles').then(r => setVehicles(r.data)).catch(() => { setVehicles([]); toast('Could not load vehicles', true); });
  }, []);
  const loadEntries = useCallback(() => {
    api.get(`/milk-entries/today?shift=${shift}&date=${today}`).then(r => setEntries(r.data)).catch(() => {});
  }, [shift]);
  useEffect(loadEntries, [loadEntries]);

  const pick = (v: any) => { setVehicle(v); setSamiti(v.samitis[0]?.samiti_id ?? null); setQty(''); };

  const submit = async () => {
    const q = Number(qty);
    if (!samiti || !(q > 0)) { toast('Choose a samiti and enter the litres', true); return; }
    setSaving(true);
    try {
      await api.post('/milk-entries', { samiti_id: samiti, shift, entry_date: today, milk_quantity_liters: q });
      toast(`Saved ${q} L`); setQty(''); loadEntries();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); } finally { setSaving(false); }
  };

  const shown = (vehicles || []).filter(v =>
    `${v.vehicle_name || ''} ${v.vehicle_number} ${v.samitis.map((x: any) => x.samiti_name).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const total = entries.reduce((a, e) => a + Number(e.milk_quantity_liters), 0);

  return (
    <Page title="Milk collection" subtitle={fmtDate(today)}
      action={<Chips value={shift} onChange={setShift} options={[{ value: 'morning', label: 'Morning shift' }, { value: 'evening', label: 'Evening shift' }]} />}>
      <Card title="1. Choose the vehicle">
        <Field value={query} onChangeText={setQuery} placeholder="Search vehicle name, number or village" />
        {!vehicles ? <Loading /> : !shown.length ? <Empty icon="truck" text="No vehicle found. The admin can add vehicles." /> : (
          <Row style={{ alignItems: 'stretch' }}>
            {shown.map(v => {
              const on = vehicle?.id === v.id;
              return (
                <Pressable key={v.id} onPress={() => pick(v)} accessibilityRole="button"
                  style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320, flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primarySoft : C.white }}>
                  <Icon name="truck" size={22} color={C.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.td, { fontWeight: '700' }]}>{v.vehicle_name || v.vehicle_number}</Text>
                    <Text style={s.hint}>{v.vehicle_name ? `${v.vehicle_number} · ` : ''}{v.samitis.map((x: any) => x.samiti_name).join(', ') || 'No samiti'}</Text>
                  </View>
                </Pressable>
              );
            })}
          </Row>
        )}
      </Card>

      {vehicle && (
        <Card title="2. Enter the milk">
          {!vehicle.samitis.length ? <Text style={s.hint}>This vehicle has no samiti. Ask the admin to assign one.</Text> : (
            <>
              <Chips value={samiti} onChange={setSamiti}
                options={vehicle.samitis.map((x: any) => ({ value: x.samiti_id as number, label: `${x.samiti_name} (${x.samiti_code})` }))} />
              <Field label="Quantity in litres" value={qty} onChangeText={setQty} keyboardType="decimal-pad" placeholder="0.0"
                onSubmitEditing={submit} style={{ fontSize: 26, fontWeight: '800', minHeight: 60 }} />
              <Chips value={qty} onChange={setQty} options={['50', '100', '200', '300', '500'].map(v => ({ value: v, label: `${v} L` }))} />
              <Button label="Save entry" icon="check" onPress={submit} busy={saving} />
            </>
          )}
        </Card>
      )}

      <Row style={{ alignItems: 'stretch' }}>
        <Stat label={`Entries, ${shift} shift today`} value={String(entries.length)} icon="format-list-numbered" />
        <Stat label="Total milk" value={`${num(total, 1)} L`} icon="water" />
      </Row>
      <Card title="Today's entries">
        {!entries.length ? <Empty text="No entries for this shift yet." /> : (
          <Table head={['Samiti', 'Code', 'Litres']}
            rows={entries.map(e => [e.samiti_name, e.code_4digit, num(e.milk_quantity_liters, 1)])} />
        )}
      </Card>
    </Page>
  );
}
