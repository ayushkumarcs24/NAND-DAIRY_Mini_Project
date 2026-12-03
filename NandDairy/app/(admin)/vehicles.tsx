import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Chips, Empty, Field, Icon, Loading, Page, Row, Sheet, s, useToast } from '../../components/ui';
import { confirmAction } from '../../utils/confirm';
import { errMsg } from '../../utils/format';

const blank = { vehicle_name: '', vehicle_number: '', driver_name: '' };

export default function Vehicles() {
  const toast = useToast();
  const [vehicles, setVehicles] = useState<any[] | null>(null);
  const [samitis, setSamitis] = useState<any[]>([]);
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState(blank);
  const [assign, setAssign] = useState<any>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    Promise.all([api.get('/vehicles'), api.get('/samitis')])
      .then(([v, sm]) => { setVehicles(v.data); setSamitis(sm.data); })
      .catch(() => { setVehicles([]); toast('Could not load vehicles', true); });
  }, []);
  useEffect(load, [load]);

  const run = async (action: () => Promise<any>, done: string) => {
    try { await action(); toast(done); load(); return true; }
    catch (e) { toast(errMsg(e, 'That did not work'), true); return false; }
  };

  const open = (v?: any) => {
    setEdit(v ? v.id : 'new');
    setForm(v ? { vehicle_name: v.vehicle_name || '', vehicle_number: v.vehicle_number, driver_name: v.driver_name || '' } : blank);
  };

  const save = async () => {
    const body = { ...form, vehicle_number: form.vehicle_number.trim().toUpperCase() };
    if (!body.vehicle_number) { toast('Enter the vehicle number', true); return; }
    if (await run(() => edit === 'new' ? api.post('/vehicles', body) : api.put(`/vehicles/${edit}`, body), 'Vehicle saved')) setEdit(null);
  };

  const set = (k: keyof typeof blank) => (v: string) => setForm(f => ({ ...f, [k]: v }));
  const free = assign ? samitis.filter(x => !assign.samitis.some((y: any) => y.samiti_id === x.id)
    && x.name.toLowerCase().includes(query.toLowerCase())) : [];

  return (
    <Page title="Vehicles" subtitle="Give each vehicle its real name, number and driver, and choose the samitis it collects from."
      action={<Button small icon="plus" label="Add vehicle" onPress={() => open()} />}>
      {!vehicles ? <Loading /> : !vehicles.length ? <Card><Empty icon="truck" text="No vehicles yet." /></Card> : (
        <Row style={{ alignItems: 'stretch' }}>
          {vehicles.map(v => (
            <Card key={v.id} style={{ flexGrow: 1, flexBasis: 320, maxWidth: '100%' }}>
              <Row style={{ flexWrap: 'nowrap' }}>
                <Icon name="truck" size={28} color={C.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{v.vehicle_name || v.vehicle_number}</Text>
                  <Text style={s.hint}>{v.vehicle_number}{v.driver_name ? ` · Driver: ${v.driver_name}` : ''}</Text>
                </View>
              </Row>
              <Row style={{ gap: 6 }}>
                {v.samitis.length === 0 && <Text style={s.hint}>No samiti assigned</Text>}
                {v.samitis.map((x: any) => (
                  <Pressable key={x.samiti_id} style={[s.chip, { flexDirection: 'row', gap: 6, alignItems: 'center' }]}
                    accessibilityLabel={`Remove ${x.samiti_name}`}
                    onPress={() => confirmAction('Remove samiti', `Remove ${x.samiti_name} from this vehicle?`, 'Remove',
                      () => run(() => api.delete(`/vehicles/${v.id}/samitis/${x.samiti_id}`), 'Samiti removed'), true)}>
                    <Text style={s.chipText}>{x.samiti_name}</Text>
                    <Icon name="close" size={13} color={C.muted} />
                  </Pressable>
                ))}
              </Row>
              <Row>
                <Button small kind="ghost" icon="pencil" label="Edit" onPress={() => open(v)} />
                <Button small kind="ghost" icon="plus" label="Samiti" onPress={() => { setQuery(''); setAssign(v); }} />
                <Button small kind="danger" icon="delete-outline" label="Delete"
                  onPress={() => confirmAction('Delete vehicle', `Delete ${v.vehicle_name || v.vehicle_number}?`, 'Delete',
                    () => run(() => api.delete(`/vehicles/${v.id}`), 'Vehicle deleted'), true)} />
              </Row>
            </Card>
          ))}
        </Row>
      )}

      <Sheet visible={edit !== null} title={edit === 'new' ? 'Add vehicle' : 'Edit vehicle'} onClose={() => setEdit(null)}>
        <Field label="Vehicle name" value={form.vehicle_name} onChangeText={set('vehicle_name')} placeholder="Make and model, or your own name for it" />
        <Field label="Registration number" value={form.vehicle_number} onChangeText={set('vehicle_number')} autoCapitalize="characters" placeholder="BR33 ..." />
        <Field label="Driver name (optional)" value={form.driver_name} onChangeText={set('driver_name')} />
        <Button label="Save vehicle" onPress={save} />
      </Sheet>

      <Sheet visible={!!assign} title="Add a samiti" onClose={() => setAssign(null)}>
        <Field value={query} onChangeText={setQuery} placeholder="Search samiti" />
        <Chips value={null} options={free.map(x => ({ value: x.id as number, label: `${x.name} (${x.code_4digit})` }))}
          onChange={async id => {
            if (await run(() => api.post(`/vehicles/${assign.id}/samitis`, { samiti_id: id }), 'Samiti added')) setAssign(null);
          }} />
      </Sheet>
    </Page>
  );
}
