import React, { useCallback, useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Badge, Button, Card, Chips, Field, Loading, Page, Row, Sheet, s, useToast } from '../../components/ui';
import { confirmAction } from '../../utils/confirm';
import { errMsg } from '../../utils/format';

const ROLES = [
  { value: 'milk-entry', label: 'Milk Collection' }, { value: 'fat-snf', label: 'Quality Testing' },
  { value: 'report', label: 'Reports' }, { value: 'distributor', label: 'Distributor' }, { value: 'admin', label: 'Admin' },
];
const roleName = (r: string) => ROLES.find(x => x.value === r)?.label || r;
const blank = { name: '', mobile_number: '', password: '', role: 'milk-entry' };

export default function Staff() {
  const toast = useToast();
  const [users, setUsers] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.get('/users').then(r => setUsers(r.data)).catch(() => { setUsers([]); toast('Could not load users', true); });
  }, []);
  useEffect(load, [load]);

  const add = async () => {
    if (!form.name.trim() || form.mobile_number.length !== 10 || form.password.length < 8) {
      toast('Enter a name, a 10-digit mobile and a password of 8 or more characters', true); return;
    }
    setSaving(true);
    try { await api.post('/users', form); toast('Account created'); setAdding(false); setForm(blank); load(); }
    catch (e) { toast(errMsg(e, 'Could not create the account'), true); } finally { setSaving(false); }
  };

  const toggle = async (u: any) => {
    try {
      await api.patch(`/users/${u.id}/toggle-active`, { is_active: !u.is_active });
      setUsers(list => list!.map(x => x.id === u.id ? { ...x, is_active: !u.is_active } : x));
    } catch { toast('Could not update', true); }
  };

  const remove = (u: any) => confirmAction('Delete account', `Permanently delete ${u.name}? Their orders are deleted too.`, 'Delete',
    async () => {
      try { await api.delete(`/users/${u.id}`); toast('Account deleted'); load(); }
      catch (e) { toast(errMsg(e, 'Could not delete'), true); }
    }, true);

  const set = (k: keyof typeof blank) => (v: string) => setForm(f => ({ ...f, [k]: v }));
  const shown = (users || []).filter(u => filter === 'all' || u.role === filter);

  return (
    <Page title="Staff & logins" subtitle="Each person gets an account for one role and signs in on that role's page."
      action={<Button small icon="account-plus" label="Add account" onPress={() => setAdding(true)} />}>
      <Chips value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, ...ROLES]} />
      {!users ? <Loading /> : shown.map(u => (
        <Card key={u.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ gap: 5, flexShrink: 1 }}>
              <Text style={s.cardTitle}>{u.name}</Text>
              <Text style={s.hint}>{u.mobile_number}{u.is_active ? '' : ' · switched off'}</Text>
              <Badge tone="primary" label={roleName(u.role)} />
            </View>
            <Row>
              <Switch value={u.is_active} onValueChange={() => toggle(u)} accessibilityLabel={`${u.name} active`}
                trackColor={{ false: C.border, true: C.primarySoft }} {...({ activeThumbColor: C.primary } as any)} thumbColor={u.is_active ? C.primary : C.faint} />
              <Button small kind="danger" icon="delete-outline" label="Delete" onPress={() => remove(u)} />
            </Row>
          </Row>
        </Card>
      ))}
      <Sheet visible={adding} title="Add account" onClose={() => setAdding(false)}>
        <Text style={s.label}>Role</Text>
        <Chips value={form.role} onChange={set('role')} options={ROLES} />
        <Field label="Full name" value={form.name} onChangeText={set('name')} />
        <Field label="Mobile number" value={form.mobile_number} maxLength={10} keyboardType="numeric" onChangeText={t => set('mobile_number')(t.replace(/\D/g, ''))} />
        <Field label="Password (8 or more characters)" value={form.password} secureTextEntry onChangeText={set('password')} />
        <Button label="Create account" onPress={add} busy={saving} />
      </Sheet>
    </Page>
  );
}
