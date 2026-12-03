import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import api from '../../services/api';
import { Button, Card, Field, Loading, Page, Sheet, Table, s, useToast } from '../../components/ui';
import { Plus, Search } from '../../components/icons';
import { errMsg, fmtDate } from '../../utils/format';

export default function Samitis() {
  const toast = useToast();
  const [list, setList] = useState<any[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    api.get('/samitis').then(r => setList(r.data)).catch(() => { setList([]); toast('Could not load samitis', true); });
  }, []);
  useEffect(load, [load]);

  const add = async () => {
    if (!name.trim()) { toast('Enter the samiti name', true); return; }
    try { await api.post('/samitis', { name: name.trim() }); toast('Samiti added'); setAdding(false); setName(''); load(); }
    catch (e) { toast(errMsg(e, 'Could not add'), true); }
  };

  const shown = (list || []).filter(x => `${x.name} ${x.code_4digit}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <Page title="Samitis" subtitle={list ? `${list.length} milk collection societies` : undefined}
      action={<Button icon={Plus} label="Add samiti" onPress={() => setAdding(true)} />}>
      <Field icon={Search} value={query} onChangeText={setQuery} placeholder="Search by name or code" />
      {!list ? <Loading /> : (
        <Card flush>
          <Table rows={shown} empty="No samitis found." columns={[
            { title: 'Samiti', flex: 2, render: x => <Text style={s.strong}>{x.name}</Text> },
            { title: 'Code', render: x => x.code_4digit },
            { title: 'Added', right: true, render: x => fmtDate(x.created_at) },
          ]} />
        </Card>
      )}
      <Sheet visible={adding} title="Add samiti" onClose={() => setAdding(false)}>
        <Field label="Samiti name" value={name} onChangeText={setName} onSubmitEditing={add} />
        <Button label="Save samiti" onPress={add} />
      </Sheet>
    </Page>
  );
}
