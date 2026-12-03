import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { Button, Card, Field, Loading, Notice, Page, Row, Segmented, Select, Stats, Table, s, useToast } from '../../components/ui';
import { Check } from '../../components/icons';
import { errMsg, fmtDate, localISO, num } from '../../utils/format';

export default function MilkEntry() {
  const toast = useToast();
  const today = localISO();
  const [shift, setShift] = useState<'morning' | 'evening'>(new Date().getHours() < 14 ? 'morning' : 'evening');
  const [vehicles, setVehicles] = useState<any[] | null>(null);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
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

  const vehicle = vehicles?.find(v => v.id === vehicleId);
  const pick = (id: number) => { setVehicleId(id); setSamiti(vehicles!.find(v => v.id === id).samitis[0]?.samiti_id ?? null); setQty(''); };

  const submit = async () => {
    const q = Number(qty);
    if (!samiti || !(q > 0)) { toast('Choose a vehicle and samiti, then enter the litres', true); return; }
    setSaving(true);
    try {
      await api.post('/milk-entries', { samiti_id: samiti, shift, entry_date: today, milk_quantity_liters: q });
      toast(`Saved ${q} L`); setQty(''); loadEntries();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); } finally { setSaving(false); }
  };

  const total = entries.reduce((a, e) => a + Number(e.milk_quantity_liters), 0);

  return (
    <Page title="Milk collection" subtitle={fmtDate(today)}
      action={<Segmented value={shift} onChange={setShift} options={[{ value: 'morning', label: 'Morning' }, { value: 'evening', label: 'Evening' }]} />}>
      <Card title="New entry">
        {!vehicles ? <Loading /> : (
          <>
            <Select label="Vehicle" placeholder="Choose a vehicle" value={vehicleId} onChange={pick}
              options={vehicles.map(v => ({ value: v.id as number, label: `${v.vehicle_name ? `${v.vehicle_name}, ` : ''}${v.vehicle_number}: ${v.samitis.map((x: any) => x.samiti_name).join(', ') || 'no samiti'}` }))} />
            {vehicle && !vehicle.samitis.length && <Notice text="This vehicle has no samiti. Ask the admin to assign one." />}
            <Select label="Samiti" placeholder={vehicle ? 'Choose a samiti' : 'Choose a vehicle first'} value={samiti} onChange={setSamiti}
              options={(vehicle?.samitis || []).map((x: any) => ({ value: x.samiti_id as number, label: `${x.samiti_name} (${x.samiti_code})` }))} />
            <Field label="Quantity (litres)" value={qty} onChangeText={setQty} keyboardType="decimal-pad" placeholder="0.0" onSubmitEditing={submit} />
            <Row><Button label="Save entry" icon={Check} onPress={submit} busy={saving} /></Row>
          </>
        )}
      </Card>

      <Stats items={[
        { label: `Entries today, ${shift} shift`, value: String(entries.length) },
        { label: 'Total milk', value: `${num(total, 1)} L` },
      ]} />
      <Card title="Today's entries" flush>
        <Table rows={entries} empty="No entries for this shift yet." columns={[
          { title: 'Samiti', flex: 2, render: e => <Text style={s.strong}>{e.samiti_name}</Text> },
          { title: 'Code', render: e => e.code_4digit },
          { title: 'Litres', right: true, render: e => num(e.milk_quantity_liters, 1) },
        ]} />
      </Card>
    </Page>
  );
}
