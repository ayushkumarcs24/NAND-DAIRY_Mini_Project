import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Field, Loading, Page, Row, Select, Sheet, Table, s, useToast } from '../../components/ui';
import { Close, Pencil, Plus, Search, Trash } from '../../components/icons';
import { confirmAction } from '../../utils/confirm';
import { errMsg } from '../../utils/format';

const blank = { vehicle_name: '', vehicle_number: '', driver_name: '' };

export default function Vehicles() {
  const toast = useToast();
  const [vehicles, setVehicles] = useState<any[] | null>(null);
  const [samitis, setSamitis] = useState<any[]>([]);
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState(blank);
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
  const shown = (vehicles || []).filter(v =>
    `${v.vehicle_name || ''} ${v.vehicle_number} ${v.driver_name || ''} ${v.samitis.map((x: any) => x.samiti_name).join(' ')}`
      .toLowerCase().includes(query.toLowerCase()));
  const editing = (vehicles || []).find(v => v.id === edit);

  return (
    <Page title="Vehicles"
      action={<Button icon={Plus} label="Add vehicle" onPress={() => open()} />}>
      <Field icon={Search} value={query} onChangeText={setQuery} placeholder="Search by name, number, driver or samiti" />
      {!vehicles ? <Loading /> : (
        <Card flush>
          <Table rows={shown} minWidth={720} empty="No vehicles found." columns={[
            { title: 'Vehicle', flex: 1.4, render: v => <Text style={s.strong}>{v.vehicle_name || 'Not named'}</Text> },
            { title: 'Number', render: v => v.vehicle_number },
            { title: 'Driver', render: v => v.driver_name || '–' },
            { title: 'Samitis', flex: 2, render: v => v.samitis.map((x: any) => x.samiti_name).join(', ') || 'None' },
            { title: '', flex: 0.8, right: true, render: v => (
              <Row style={{ flexWrap: 'nowrap', gap: 6 }}>
                <Button small kind="secondary" icon={Pencil} a11y={`Edit ${v.vehicle_number}`} onPress={() => open(v)} />
                <Button small kind="danger" icon={Trash} a11y={`Delete ${v.vehicle_number}`}
                  onPress={() => confirmAction('Delete vehicle', `Delete ${v.vehicle_name || v.vehicle_number}?`, 'Delete',
                    () => run(() => api.delete(`/vehicles/${v.id}`), 'Vehicle deleted'), true)} />
              </Row>
            ) },
          ]} />
        </Card>
      )}

      <Sheet visible={edit !== null} title={edit === 'new' ? 'Add vehicle' : 'Edit vehicle'} onClose={() => setEdit(null)}>
        <Field label="Vehicle name" value={form.vehicle_name} onChangeText={set('vehicle_name')} placeholder="Make and model, or your own name for it" />
        <Field label="Registration number" value={form.vehicle_number} onChangeText={set('vehicle_number')} autoCapitalize="characters" placeholder="BR33 ..." />
        <Field label="Driver name (optional)" value={form.driver_name} onChangeText={set('driver_name')} />
        <Button label="Save vehicle" onPress={save} />
        {editing && (
          <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 14 }}>
            <Text style={s.label}>Assigned samitis</Text>
            <Row>
              {editing.samitis.length === 0 && <Text style={s.hint}>None yet.</Text>}
              {editing.samitis.map((x: any) => (
                <Pressable key={x.samiti_id} accessibilityRole="button" accessibilityLabel={`Remove ${x.samiti_name}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.strong, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 }}
                  onPress={() => run(() => api.delete(`/vehicles/${editing.id}/samitis/${x.samiti_id}`), `${x.samiti_name} removed`)}>
                  <Text style={s.td}>{x.samiti_name}</Text>
                  <Close size={13} color={C.muted} />
                </Pressable>
              ))}
            </Row>
            <Select placeholder="Add a samiti" value={null}
              options={samitis.filter(x => !editing.samitis.some((y: any) => y.samiti_id === x.id))
                .map(x => ({ value: x.id as number, label: `${x.name} (${x.code_4digit})` }))}
              onChange={id => run(() => api.post(`/vehicles/${editing.id}/samitis`, { samiti_id: id }), 'Samiti added')} />
          </View>
        )}
      </Sheet>
    </Page>
  );
}
