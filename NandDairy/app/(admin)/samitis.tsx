import React, { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import { Button, Card, Field, Loading, Page, Sheet, Table, useToast } from '../../components/ui';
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
      action={<Button small icon="plus" label="Add samiti" onPress={() => setAdding(true)} />}>
      <Field value={query} onChangeText={setQuery} placeholder="Search by name or code" />
      {!list ? <Loading /> : (
        <Card>
          <Table head={['Samiti', 'Code', 'Added']} rows={shown.map(x => [x.name, x.code_4digit, fmtDate(x.created_at)])} />
        </Card>
      )}
      <Sheet visible={adding} title="Add samiti" onClose={() => setAdding(false)}>
        <Field label="Samiti name" value={name} onChangeText={setName} onSubmitEditing={add} />
        <Button label="Add samiti" onPress={add} />
      </Sheet>
    </Page>
  );
}
