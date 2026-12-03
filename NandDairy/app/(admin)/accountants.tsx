import React, { useCallback, useEffect, useState } from 'react';
import { Switch, Text } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Field, Loading, Page, Select, Sheet, Table, s, useToast } from '../../components/ui';
import { Trash, UserPlus } from '../../components/icons';
import { confirmAction } from '../../utils/confirm';
import { errMsg } from '../../utils/format';

const ROLES = [
  { value: 'milk-entry', label: 'Milk collection' }, { value: 'fat-snf', label: 'Quality testing' },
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
    <Page title="Staff"
      action={<Button icon={UserPlus} label="Add account" onPress={() => setAdding(true)} />}>
      <Select label="Role" width={220} value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All roles' }, ...ROLES]} />
      {!users ? <Loading /> : (
        <Card flush>
          <Table rows={shown} minWidth={620} empty="No accounts for this role." columns={[
            { title: 'Name', flex: 1.6, render: u => <Text style={s.strong}>{u.name}</Text> },
            { title: 'Mobile', render: u => u.mobile_number },
            { title: 'Role', render: u => roleName(u.role) },
            { title: 'Active', flex: 0.6, right: true, render: u => (
              <Switch value={u.is_active} onValueChange={() => toggle(u)} accessibilityLabel={`${u.name} active`}
                {...({ activeThumbColor: '#fff' } as any)} trackColor={{ false: C.strong, true: C.primary }} thumbColor="#fff" />
            ) },
            { title: '', flex: 0.4, right: true, render: u => <Button small kind="danger" icon={Trash} a11y={`Delete ${u.name}`} onPress={() => remove(u)} /> },
          ]} />
        </Card>
      )}
      <Sheet visible={adding} title="Add account" onClose={() => setAdding(false)}>
        <Select label="Role for the new account" value={form.role} onChange={set('role')} options={ROLES} />
        <Field label="Full name" value={form.name} onChangeText={set('name')} />
        <Field label="Mobile number" value={form.mobile_number} maxLength={10} keyboardType="numeric" onChangeText={t => set('mobile_number')(t.replace(/\D/g, ''))} />
        <Field label="Password (8 or more characters)" value={form.password} secureTextEntry onChangeText={set('password')} />
        <Button label="Create account" onPress={add} busy={saving} />
      </Sheet>
    </Page>
  );
}
